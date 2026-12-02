import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import {
  DEFAULT_CHANNELS,
  COUNTRY_METADATA,
  CHANNEL_REGIONS,
  TARGET_TRANSLATION_LANGUAGES,
  TARGET_LANGUAGE_GROUPS,
  rewriteM3u8Manifest,
  resolveAudioPlaylistFromMaster,
  pcm24kToWavBuffer,
  getTargetLanguageByCode,
  trimPcmBufferToMaxDuration,
  computePcmRms,
  parseHlsSegmentDurationMs,
  computeLiveAudioBufferTargets,
} from './src/utils/iptvLogic.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function resolveFfmpegBinary(): string {
  const candidates = [
    process.env.FFMPEG_PATH,
    typeof ffmpegStatic === 'string' ? ffmpegStatic : null,
    '/usr/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        try {
          fs.accessSync(candidate, fs.constants.X_OK);
        } catch {
          fs.chmodSync(candidate, 0o755);
        }
        return candidate;
      }
    } catch {
      // try next candidate
    }
  }
  return 'ffmpeg';
}

const FFMPEG_BIN = resolveFfmpegBinary();

// Live streaming pacing & anti-dropout constants
const PCM16K_BYTES_PER_SEC = 16000 * 2; // 32,000 bytes/sec (16kHz mono 16-bit LE)
const PACER_TICK_MS = 100; // Smooth 100ms wall-clock paced ticks (exact 1.00x real-time)
const PACER_MAX_SLICE_BYTES = (PCM16K_BYTES_PER_SEC * 250) / 1000; // Cap single send to 250ms (8,000 bytes)
const PROACTIVE_SESSION_ROTATE_MS = 270_000; // Rotate make-before-break every 4.5 min (and immediately on goAway)
const WATCHDOG_STALL_SPEECH_MS = 35_000; // Only recycle if 35s of continuous audio yields zero output (avoids music bumpers)
const DRAIN_HANDOFF_MAX_MS = 4_200; // Allow retiring session up to 4.2s to finish its final sentence cleanly
const PCM24K_STREAM_MIN_BYTES = 9_600; // ~0.20s of 24kHz 16-bit mono PCM per low-latency SSE audio chunk

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  Accept: '*/*',
};

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Converts a media buffer (.ts, .aac, .m4s, .webm, .mp4) into 16kHz 16-bit mono PCM
 * using /usr/bin/ffmpeg via stdin/stdout pipes.
 */
function extractPcm16kFromMediaBuffer(inputBuffer: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const ff = spawn(FFMPEG_BIN, [
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-f',
      's16le',
      'pipe:1',
    ]);

    const outChunks: Buffer[] = [];
    let stderrText = '';

    ff.stdout.on('data', (chunk: Buffer) => {
      outChunks.push(chunk);
    });

    ff.stderr.on('data', (chunk: Buffer) => {
      stderrText += chunk.toString();
    });

    ff.on('error', (err) => {
      reject(err);
    });

    ff.on('close', (code) => {
      if (outChunks.length > 0) {
        resolve(Buffer.concat(outChunks));
      } else if (code === 0) {
        resolve(Buffer.alloc(0));
      } else {
        reject(new Error(stderrText || `ffmpeg exited with code ${code}`));
      }
    });

    ff.stdin.on('error', () => {
      // Ignore EPIPE if ffmpeg closes stdin early
    });
    ff.stdin.write(inputBuffer);
    ff.stdin.end();
  });
}

/**
 * Resolves the concrete media playlist URL containing audio segments from a master or media .m3u8 URL.
 */
async function resolveLiveMediaPlaylistUrl(streamUrl: string): Promise<{
  mediaPlaylistUrl: string;
  initMapUrl: string | null;
}> {
  const resp = await fetch(streamUrl, {
    headers: BROWSER_HEADERS,
    redirect: 'follow',
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} loading playlist`);
  }
  const finalMasterUrl = resp.url || streamUrl;
  const text = await resp.text();

  if (text.includes('#EXTINF')) {
    let initMapUrl: string | null = null;
    const mapMatch = text.match(/#EXT-X-MAP:[^\n]*URI="([^"]+)"/i);
    if (mapMatch?.[1]) {
      initMapUrl = new URL(mapMatch[1], finalMasterUrl).toString();
    }
    return { mediaPlaylistUrl: finalMasterUrl, initMapUrl };
  }

  const resolvedUrl = resolveAudioPlaylistFromMaster(text, finalMasterUrl);
  const subResp = await fetch(resolvedUrl, {
    headers: BROWSER_HEADERS,
    redirect: 'follow',
  });
  const finalSubUrl = subResp.url || resolvedUrl;
  const subText = await subResp.text();

  let initMapUrl: string | null = null;
  const mapMatch = subText.match(/#EXT-X-MAP:[^\n]*URI="([^"]+)"/i);
  if (mapMatch?.[1]) {
    initMapUrl = new URL(mapMatch[1], finalSubUrl).toString();
  }

  return { mediaPlaylistUrl: finalSubUrl, initMapUrl };
}

/**
 * Fetches a media playlist and returns the list of segment URLs in chronological order.
 */
async function fetchMediaPlaylistSegments(mediaPlaylistUrl: string): Promise<{
  segmentUrls: string[];
  initMapUrl: string | null;
  segmentDurationMs: number;
}> {
  const resp = await fetch(mediaPlaylistUrl, {
    headers: BROWSER_HEADERS,
    redirect: 'follow',
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching media playlist`);
  }
  const baseUrl = resp.url || mediaPlaylistUrl;
  const text = await resp.text();
  const segmentDurationMs = parseHlsSegmentDurationMs(text);

  let initMapUrl: string | null = null;
  const mapMatch = text.match(/#EXT-X-MAP:[^\n]*URI="([^"]+)"/i);
  if (mapMatch?.[1]) {
    initMapUrl = new URL(mapMatch[1], baseUrl).toString();
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const segmentUrls = lines.map((line) => new URL(line, baseUrl).toString());
  return { segmentUrls, initMapUrl, segmentDurationMs };
}

/**
 * Runs a one-shot translation of a 16kHz PCM audio buffer into any target language
 * using gemini-3.5-live-translate-preview.
 */
async function translatePcm16kBufferOnce(
  ai: GoogleGenAI,
  pcm16k: Buffer,
  targetLanguageCode = 'ru'
): Promise<{
  originalText: string;
  translatedText: string;
  audioWavBase64: string | null;
}> {
  const targetLang = getTargetLanguageByCode(targetLanguageCode);

  return new Promise(async (resolve, reject) => {
    let origText = '';
    let outText = '';
    const outPcm24k: Buffer[] = [];
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (idleTimer) clearTimeout(idleTimer);
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
      const audioWavBase64 =
        outPcm24k.length > 0
          ? pcm24kToWavBuffer(Buffer.concat(outPcm24k), 24000).toString('base64')
          : null;
      resolve({
        originalText: origText.trim(),
        translatedText: outText.trim(),
        audioWavBase64,
      });
    };

    const timeoutId = setTimeout(finish, 9500);
    let idleTimer: NodeJS.Timeout | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let sessionRef: any = null;

    try {
      sessionRef = await ai.live.connect({
        model: 'gemini-3.5-live-translate-preview',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: targetLang.code,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onmessage: (msg: LiveServerMessage) => {
            const sc = msg.serverContent;
            if (sc?.inputTranscription?.text) {
              origText += sc.inputTranscription.text;
            }
            if (sc?.outputTranscription?.text) {
              outText += sc.outputTranscription.text;
            }
            if (sc?.modelTurn?.parts) {
              for (const part of sc.modelTurn.parts) {
                if (part.inlineData?.data) {
                  outPcm24k.push(Buffer.from(part.inlineData.data, 'base64'));
                }
              }
            }
            if (outText.trim().length > 0) {
              if (idleTimer) clearTimeout(idleTimer);
              idleTimer = setTimeout(finish, 1400);
            }
            if (sc?.turnComplete && outText.trim().length > 0) {
              if (idleTimer) clearTimeout(idleTimer);
              idleTimer = setTimeout(finish, 550);
            }
          },
          onerror: (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeoutId);
              reject(err);
            }
          },
          onclose: () => {
            finish();
          },
        },
      });

      const chunkSize = 16000;
      for (let offset = 0; offset < pcm16k.length; offset += chunkSize) {
        if (settled) break;
        const slice = pcm16k.subarray(offset, offset + chunkSize);
        sessionRef.sendRealtimeInput({
          audio: {
            data: slice.toString('base64'),
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      }
      // Trailing 0.5s silence triggers immediate VAD flush
      const silence = Buffer.alloc(16000);
      sessionRef.sendRealtimeInput({
        audio: {
          data: silence.toString('base64'),
          mimeType: 'audio/pcm;rate=16000',
        },
      });
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timeoutId);
        reject(err);
      }
    }
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  /**
   * GET /api/channels
   * Returns the verified built-in channel catalog, country metadata, and regions
   * so native mobile/TV clients (Android) stay automatically in sync with the web app.
   */
  app.get('/api/channels', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      channels: DEFAULT_CHANNELS,
      countries: COUNTRY_METADATA,
      regions: CHANNEL_REGIONS,
    });
  });

  /**
   * GET /api/languages
   * Returns all supported target translation languages and regional groups.
   */
  app.get('/api/languages', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      languages: TARGET_TRANSLATION_LANGUAGES,
      groups: TARGET_LANGUAGE_GROUPS,
    });
  });

  /**
   * GET /api/hls-proxy?url=<encoded_url>
   * Full server-side HLS (.m3u8) and MPEG-TS (.ts / .m4s / .aac / .mp4) stream proxy.
   */
  app.get('/api/hls-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing ?url= parameter' });
      return;
    }

    let parsedTarget: URL;
    try {
      parsedTarget = new URL(rawUrl);
      if (parsedTarget.protocol !== 'http:' && parsedTarget.protocol !== 'https:') {
        res.status(400).json({ error: 'Only http:// and https:// URLs are supported' });
        return;
      }
    } catch {
      res.status(400).json({ error: 'Invalid stream URL' });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const upstreamResp = await fetch(parsedTarget.toString(), {
        headers: BROWSER_HEADERS,
        redirect: 'follow',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!upstreamResp.ok) {
        res.status(upstreamResp.status).json({
          error: `Upstream IPTV server returned HTTP ${upstreamResp.status}`,
        });
        return;
      }

      const finalUrl = upstreamResp.url || parsedTarget.toString();
      const contentType = (upstreamResp.headers.get('content-type') || '').toLowerCase();
      const cleanPath = finalUrl.split('?')[0].toLowerCase();

      const isM3u8ByUrlOrHeader =
        contentType.includes('mpegurl') ||
        contentType.includes('m3u') ||
        cleanPath.endsWith('.m3u8') ||
        cleanPath.endsWith('.m3u');

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

      if (isM3u8ByUrlOrHeader) {
        const manifestText = await upstreamResp.text();
        if (manifestText.trimStart().startsWith('#EXTM3U')) {
          const rewritten = rewriteM3u8Manifest(manifestText, finalUrl, '/api/hls-proxy?url=');
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.send(rewritten);
          return;
        }
      }

      const arrayBuf = await upstreamResp.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      if (buffer.length >= 7 && buffer.subarray(0, 7).toString('utf-8') === '#EXTM3U') {
        const manifestText = buffer.toString('utf-8');
        const rewritten = rewriteM3u8Manifest(manifestText, finalUrl, '/api/hls-proxy?url=');
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.send(rewritten);
        return;
      }

      res.setHeader('Content-Type', contentType || 'video/mp2t');
      res.setHeader('Cache-Control', 'public, max-age=10');
      res.send(buffer);
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const message = err instanceof Error ? err.message : 'Stream proxy error';
      res.status(502).json({ error: `Failed to proxy stream: ${message}` });
    }
  });

  /**
   * GET /api/live-translation/stream?streamUrl=...&channelName=...&languageCode=...&targetLanguageCode=...
   * Continuous, zero-dropout, low-latency SSE live stream speech-to-speech translator:
   * - Extracts live 16kHz PCM from active HLS segments via ffmpeg
   * - Feeds audio at steady 1x real-time pace (250ms chunks / 240ms) with a 4.5s max lag cap
   * - Uses proactive make-before-break 95s session rotation + GoAway/close auto-recovery + stall watchdog
   *   so translation NEVER stops after ~2 minutes and NEVER drifts behind the live video
   * - Streams low-latency 24kHz PCM audio chunks ('audio_chunk'), live ticker text ('interim'),
   *   and completed log entries ('segment') in ANY selected target language.
   */
  app.get('/api/live-translation/stream', async (req, res) => {
    const streamUrl = typeof req.query.streamUrl === 'string' ? req.query.streamUrl.trim() : '';
    const channelName =
      typeof req.query.channelName === 'string' ? req.query.channelName.trim() : 'IPTV Channel';
    const languageCode =
      typeof req.query.languageCode === 'string' ? req.query.languageCode.trim() : 'AUTO';
    const rawTargetLang =
      typeof req.query.targetLanguageCode === 'string' ? req.query.targetLanguageCode.trim() : 'ru';
    const targetLang = getTargetLanguageByCode(rawTargetLang);

    if (!streamUrl) {
      res.status(400).json({ error: 'Missing streamUrl parameter' });
      return;
    }

    const ai = getAiClient();

    req.socket?.setNoDelay(true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': stream-open\n\n');

    if (!ai) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          fatal: true,
          message:
            'На сервере не настроен GEMINI_API_KEY. Проверьте ключ в Settings → Secrets и повторно опубликуйте приложение.',
        })}\n\n`
      );
      res.end();
      return;
    }

    let isClosed = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let activeSession: any = null;
    let activeSessionId = 0;
    let activeSessionOpenedAt = 0;
    let isRotatingSession = false;
    let consecutiveConnectErrors = 0;
    let consecutivePollErrors = 0;

    // Graceful draining handoff state so rotating sessions never cut off or overlap voices
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let drainingSession: any = null;
    let drainingSessionId: number | null = null;
    let drainingCloseTimer: NodeJS.Timeout | null = null;
    let heldNewSessionAudio: Buffer[] = [];

    let pollTimerId: NodeJS.Timeout | null = null;
    let pacerIntervalId: NodeJS.Timeout | null = null;
    let watchdogIntervalId: NodeJS.Timeout | null = null;
    let heartbeatIntervalId: NodeJS.Timeout | null = null;
    let flushTimerId: NodeJS.Timeout | null = null;

    // Adaptive HLS buffer targets (updated automatically from #EXTINF / #EXT-X-TARGETDURATION)
    let bufferTargets = computeLiveAudioBufferTargets(4000);

    // Zero-starvation PCM ring buffer (16kHz 16-bit mono)
    let pendingPcm16k: Buffer = Buffer.alloc(0);
    let speechFedSinceOutputMs = 0;

    // Live output accumulators
    let accOriginal = '';
    let accTranslated = '';
    let accSegmentPcm24k: Buffer[] = [];
    let streamOutPcm24k: Buffer[] = [];
    let streamOutPcm24kBytes = 0;
    let segmentSeq = 0;

    const sendSse = (eventType: string, payload: Record<string, unknown>) => {
      if (isClosed) return;
      try {
        res.write(`data: ${JSON.stringify({ type: eventType, ...payload })}\n\n`);
      } catch {
        // ignore write errors on closed socket
      }
    };

    const flushStreamingAudioChunk = (force = false) => {
      if (streamOutPcm24kBytes === 0) return;
      if (!force && streamOutPcm24kBytes < PCM24K_STREAM_MIN_BYTES) return;
      const merged = Buffer.concat(streamOutPcm24k);
      streamOutPcm24k = [];
      streamOutPcm24kBytes = 0;
      sendSse('audio_chunk', {
        pcm24kBase64: merged.toString('base64'),
        sampleRate: 24000,
        targetLanguageCode: targetLang.code,
      });
    };

    const finalizeDrainingSession = () => {
      if (drainingCloseTimer) {
        clearTimeout(drainingCloseTimer);
        drainingCloseTimer = null;
      }
      const oldSess = drainingSession;
      drainingSession = null;
      drainingSessionId = null;

      if (oldSess) {
        try {
          oldSess.close();
        } catch {
          // ignore
        }
      }

      // Flush any trailing audio from old session before seamlessly starting held audio from new session
      flushStreamingAudioChunk(true);

      if (heldNewSessionAudio.length > 0 && !isClosed) {
        for (const buf of heldNewSessionAudio) {
          accSegmentPcm24k.push(buf);
          streamOutPcm24k.push(buf);
          streamOutPcm24kBytes += buf.length;
        }
        heldNewSessionAudio = [];
        flushStreamingAudioChunk(false);
      }
    };

    const flushAccumulatedSegment = () => {
      if (flushTimerId) {
        clearTimeout(flushTimerId);
        flushTimerId = null;
      }

      // Ensure any remaining audio bytes are flushed to the WebAudio streaming player immediately
      flushStreamingAudioChunk(true);

      const cleanTranslated = accTranslated.replace(/\s+/g, ' ').trim();
      const cleanOriginal = accOriginal.replace(/\s+/g, ' ').trim();

      if (!cleanTranslated && !cleanOriginal) {
        return;
      }

      const audioWavBase64 =
        accSegmentPcm24k.length > 0
          ? pcm24kToWavBuffer(Buffer.concat(accSegmentPcm24k), 24000).toString('base64')
          : null;

      accOriginal = '';
      accTranslated = '';
      accSegmentPcm24k = [];
      segmentSeq += 1;

      sendSse('segment', {
        id: `live-seg-${Date.now()}-${segmentSeq}`,
        channelName,
        languageCode,
        targetLanguageCode: targetLang.code,
        targetLanguageLabel: targetLang.shortCode,
        originalText: cleanOriginal || 'Прямой эфир телеканала',
        translatedText: cleanTranslated,
        russianText: cleanTranslated,
        audioWavBase64,
        timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
      });
    };

    const scheduleFlush = (delayMs: number) => {
      if (flushTimerId) {
        clearTimeout(flushTimerId);
      }
      flushTimerId = setTimeout(() => {
        flushAccumulatedSegment();
      }, delayMs);
    };

    /**
     * Opens a fresh Gemini Live Translate WebSocket session and performs a seamless
     * make-before-break draining handoff so sentences NEVER cut off or overlap.
     */
    const openAndActivateLiveSession = async (reason: 'initial' | 'rotate' | 'recover') => {
      if (isClosed || isRotatingSession) return;
      isRotatingSession = true;
      const prevSessionId = activeSessionId;
      const mySessionId = ++activeSessionId;

      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let newSession: any = null;
        let sessionReadyResolve: (() => void) | null = null;
        const sessionReadyPromise = new Promise<void>((resolve) => {
          sessionReadyResolve = resolve;
          setTimeout(resolve, 1800);
        });

        newSession = await ai.live.connect({
          model: 'gemini-3.5-live-translate-preview',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode: targetLang.code,
              echoTargetLanguage: false,
            },
          },
          callbacks: {
            onopen: () => {
              if (reason === 'initial') {
                sendSse('status', {
                  status: 'connected',
                  message: `Синхронный перевод эфира «${channelName}» (${languageCode} → ${targetLang.shortCode}) активен`,
                });
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (isClosed) return;

              if (message.setupComplete && sessionReadyResolve) {
                const r = sessionReadyResolve;
                sessionReadyResolve = null;
                r();
              }

              // Proactive handoff if Gemini signals impending connection wrap-up
              if (message.goAway && mySessionId === activeSessionId) {
                void openAndActivateLiveSession('rotate');
              }

              const sc = message.serverContent;
              if (!sc) return;

              const isFromDrainingSession =
                drainingSessionId !== null && mySessionId === drainingSessionId;
              const isFromActiveSession = mySessionId === activeSessionId;

              if (!isFromActiveSession && !isFromDrainingSession) {
                return;
              }

              // Any valid server output resets the speech stall watchdog
              speechFedSinceOutputMs = 0;

              let updatedText = false;

              if (sc.inputTranscription?.text) {
                accOriginal += sc.inputTranscription.text;
                updatedText = true;
              }

              if (sc.outputTranscription?.text) {
                accTranslated += sc.outputTranscription.text;
                updatedText = true;
              }

              if (sc.modelTurn?.parts) {
                for (const part of sc.modelTurn.parts) {
                  if (part.inlineData?.data) {
                    const pcmBuf = Buffer.from(part.inlineData.data, 'base64');
                    if (pcmBuf.length > 0) {
                      if (isFromActiveSession && drainingSessionId !== null) {
                        // Hold new session's opening syllables briefly until retiring session finishes its sentence
                        heldNewSessionAudio.push(pcmBuf);
                      } else {
                        accSegmentPcm24k.push(pcmBuf);
                        streamOutPcm24k.push(pcmBuf);
                        streamOutPcm24kBytes += pcmBuf.length;
                        flushStreamingAudioChunk(false);
                      }
                    }
                  }
                }
              }

              const currentTranslated = accTranslated.replace(/\s+/g, ' ').trim();
              const currentOriginal = accOriginal.replace(/\s+/g, ' ').trim();

              if (updatedText && (currentTranslated || currentOriginal)) {
                sendSse('interim', {
                  channelName,
                  languageCode,
                  targetLanguageCode: targetLang.code,
                  targetLanguageLabel: targetLang.shortCode,
                  originalText: currentOriginal,
                  translatedText: currentTranslated,
                  russianText: currentTranslated,
                  timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
                });
              }

              const endsWithSentencePunct = /[.!?。！？…]\s*$/.test(currentTranslated);
              if (currentTranslated.length >= 38 && endsWithSentencePunct) {
                flushAccumulatedSegment();
              } else if (currentTranslated.length >= 135) {
                flushAccumulatedSegment();
              } else if (currentTranslated.length > 0) {
                scheduleFlush(1400);
              }

              if (sc.turnComplete) {
                if (isFromDrainingSession) {
                  // Retiring session finished its final sentence cleanly — hand off audio immediately
                  setTimeout(() => {
                    if (drainingSessionId === mySessionId) {
                      finalizeDrainingSession();
                    }
                  }, 300);
                } else if (currentTranslated.length > 0) {
                  scheduleFlush(350);
                }
              }
            },
            onerror: (err: unknown) => {
              const errMsg =
                err && typeof err === 'object' && 'message' in err
                  ? String((err as { message: unknown }).message)
                  : 'Ошибка соединения с Gemini Live';
              console.error('[IVVO Live] Session error:', errMsg);
              if (drainingSessionId === mySessionId) {
                finalizeDrainingSession();
                return;
              }
              if (!isClosed && mySessionId === activeSessionId) {
                consecutiveConnectErrors += 1;
                if (consecutiveConnectErrors >= 2) {
                  sendSse('error', {
                    fatal: false,
                    message: `Сбой перевода речи: ${errMsg}`,
                  });
                }
                setTimeout(() => {
                  if (!isClosed) void openAndActivateLiveSession('recover');
                }, 600);
              }
            },
            onclose: (ev?: { code?: number; reason?: string }) => {
              if (ev?.reason) {
                console.warn('[IVVO Live] Session closed:', ev.code, ev.reason);
              }
              if (drainingSessionId === mySessionId) {
                finalizeDrainingSession();
                return;
              }
              // If the currently active session closed unexpectedly, immediately open a fresh one
              if (!isClosed && mySessionId === activeSessionId) {
                activeSession = null;
                setTimeout(() => {
                  if (!isClosed) void openAndActivateLiveSession('recover');
                }, 350);
              }
            },
          },
        });

        await sessionReadyPromise;
        if (isClosed) {
          try {
            newSession.close();
          } catch {
            // ignore
          }
          return;
        }

        // Clean up any older draining session before starting a new handoff
        if (drainingSession) {
          finalizeDrainingSession();
        }

        // Atomic make-before-break swap WITHOUT chopping pendingPcm16k audio
        const previousSession = activeSession;
        activeSession = newSession;
        activeSessionOpenedAt = Date.now();
        speechFedSinceOutputMs = 0;
        consecutiveConnectErrors = 0;

        if (previousSession) {
          drainingSession = previousSession;
          drainingSessionId = prevSessionId;
          heldNewSessionAudio = [];
          // Send a brief 400ms trailing silence to the retiring session so its VAD flushes its final sentence
          try {
            const tailSilence = Buffer.alloc((PCM16K_BYTES_PER_SEC * 400) / 1000);
            previousSession.sendRealtimeInput({
              audio: {
                data: tailSilence.toString('base64'),
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } catch {
            // ignore if already closed
          }
          drainingCloseTimer = setTimeout(() => {
            if (drainingSessionId === prevSessionId) {
              finalizeDrainingSession();
            }
          }, DRAIN_HANDOFF_MAX_MS);
        }
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error('[IVVO Live] Connect failed:', errMsg);
        consecutiveConnectErrors += 1;
        const isAuthOrConfigError = /API_KEY|PERMISSION_DENIED|UNAUTHENTICATED|403|401|NOT_FOUND|404/i.test(
          errMsg
        );
        if (!isClosed) {
          if (isAuthOrConfigError || consecutiveConnectErrors >= 2) {
            sendSse('error', {
              fatal: isAuthOrConfigError,
              message: isAuthOrConfigError
                ? `Ошибка доступа к Gemini Live API (${errMsg}). Проверьте GEMINI_API_KEY в Settings → Secrets.`
                : `Не удалось подключиться к переводу речи: ${errMsg}`,
            });
          }
          if (isAuthOrConfigError) {
            cleanup();
            res.end();
          } else {
            setTimeout(() => {
              if (!isClosed) void openAndActivateLiveSession('recover');
            }, Math.min(4000, 1200 * consecutiveConnectErrors));
          }
        }
      } finally {
        isRotatingSession = false;
      }
    };

    const cleanup = () => {
      if (isClosed) return;
      isClosed = true;
      if (pollTimerId) {
        clearTimeout(pollTimerId);
        pollTimerId = null;
      }
      if (pacerIntervalId) {
        clearInterval(pacerIntervalId);
        pacerIntervalId = null;
      }
      if (watchdogIntervalId) {
        clearInterval(watchdogIntervalId);
        watchdogIntervalId = null;
      }
      if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = null;
      }
      if (flushTimerId) {
        clearTimeout(flushTimerId);
        flushTimerId = null;
      }
      if (drainingCloseTimer) {
        clearTimeout(drainingCloseTimer);
        drainingCloseTimer = null;
      }
      pendingPcm16k = Buffer.alloc(0);
      heldNewSessionAudio = [];
      if (drainingSession) {
        try {
          drainingSession.close();
        } catch {
          // ignore
        }
        drainingSession = null;
        drainingSessionId = null;
      }
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // ignore
        }
        activeSession = null;
      }
    };

    req.on('close', cleanup);

    try {
      sendSse('status', {
        status: 'connecting',
        message: `Подключение к эфиру «${channelName}» (${languageCode} → ${targetLang.shortCode})...`,
      });

      // Open initial Live API session and resolve HLS audio media playlist in parallel
      const [, playlistInfo] = await Promise.all([
        openAndActivateLiveSession('initial'),
        resolveLiveMediaPlaylistUrl(streamUrl),
      ]);

      if (isClosed) return;

      const { mediaPlaylistUrl, initMapUrl: initialMapUrl } = playlistInfo;

      let cachedInitSegment: Buffer | null = null;
      if (initialMapUrl) {
        try {
          const initResp = await fetch(initialMapUrl, { headers: BROWSER_HEADERS });
          if (initResp.ok) {
            cachedInitSegment = Buffer.from(await initResp.arrayBuffer());
          }
        } catch {
          // ignore
        }
      }

      const processedSegments = new Set<string>();
      let isPollingNow = false;
      let isFirstBatch = true;

      const pollLiveSegments = async () => {
        if (isClosed || isPollingNow) return;
        isPollingNow = true;

        try {
          const { segmentUrls, initMapUrl, segmentDurationMs } =
            await fetchMediaPlaylistSegments(mediaPlaylistUrl);
          bufferTargets = computeLiveAudioBufferTargets(segmentDurationMs);

          if (!cachedInitSegment && initMapUrl) {
            try {
              const initResp = await fetch(initMapUrl, { headers: BROWSER_HEADERS });
              if (initResp.ok) {
                cachedInitSegment = Buffer.from(await initResp.arrayBuffer());
              }
            } catch {
              // ignore
            }
          }

          if (segmentUrls.length === 0) return;

          const wasFirstBatch = isFirstBatch;
          let candidateUrls: string[];
          if (isFirstBatch) {
            isFirstBatch = false;
            // Start cleanly on the latest full segment (or 2 segments if very short <= 2.5s)
            // so the audio buffer NEVER starves while waiting for the next HLS segment
            const initialSegCount = segmentDurationMs <= 2500 ? 2 : 1;
            const startIndex = Math.max(0, segmentUrls.length - initialSegCount);
            for (let i = 0; i < startIndex; i++) {
              processedSegments.add(segmentUrls[i]);
            }
            candidateUrls = segmentUrls.slice(startIndex);
          } else {
            // Take all newly published unseen segments up to maxSegmentsPerPoll
            candidateUrls = segmentUrls
              .filter((u) => !processedSegments.has(u))
              .slice(-bufferTargets.maxSegmentsPerPoll);
          }

          for (const segUrl of candidateUrls) {
            if (isClosed) break;
            processedSegments.add(segUrl);

            if (processedSegments.size > 200) {
              const firstItem = processedSegments.values().next().value;
              if (firstItem) processedSegments.delete(firstItem);
            }

            const segResp = await fetch(segUrl, { headers: BROWSER_HEADERS });
            if (!segResp.ok) continue;

            const rawSegBuf = Buffer.from(await segResp.arrayBuffer());
            const inputBuf = cachedInitSegment
              ? Buffer.concat([cachedInitSegment, rawSegBuf])
              : rawSegBuf;

            let pcm16k = await extractPcm16kFromMediaBuffer(inputBuf);
            if (pcm16k.length === 0 || isClosed) continue;

            // ONLY trim on initial cold start (retaining a full segment so it never starves).
            // Never truncate subsequent live segments mid-sentence!
            if (wasFirstBatch && pendingPcm16k.length === 0) {
              pcm16k = trimPcmBufferToMaxDuration(pcm16k, bufferTargets.initialKeepMs, 16000);
            }

            pendingPcm16k = trimPcmBufferToMaxDuration(
              Buffer.concat([pendingPcm16k, pcm16k]),
              bufferTargets.maxQueueMs,
              16000
            );
            consecutivePollErrors = 0;
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err);
          console.error('[IVVO Live] Audio extract/poll error:', errMsg);
          consecutivePollErrors += 1;
          const isFfmpegMissing = /ENOENT/i.test(errMsg);
          if (isFfmpegMissing || consecutivePollErrors >= 3) {
            sendSse('error', {
              fatal: isFfmpegMissing,
              message: isFfmpegMissing
                ? 'На сервере не найден аудиодекодер ffmpeg для захвата потока.'
                : `Не удаётся получить аудиопоток канала (${errMsg}). Попробуйте другой канал.`,
            });
            if (isFfmpegMissing) {
              cleanup();
              res.end();
            }
          }
        } finally {
          isPollingNow = false;
        }
      };

      // Exact 1.00x wall-clock PCM pacer (gently 1.03x only if backlog exceeds softCatchupMs)
      // Eliminates the 1.042x buffer-drain starvation loop that caused pauses on 6s HLS segments.
      let lastPacerNow = Date.now();
      let pendingBytesBudget = 0;

      pacerIntervalId = setInterval(() => {
        const now = Date.now();
        const elapsedMs = Math.min(250, Math.max(0, now - lastPacerNow));
        lastPacerNow = now;

        if (isClosed || !activeSession) {
          pendingBytesBudget = 0;
          return;
        }

        if (pendingPcm16k.length === 0) {
          // Do not accumulate burst debt while waiting for a delayed CDN segment
          pendingBytesBudget = 0;
          return;
        }

        const queuedMs = (pendingPcm16k.length / PCM16K_BYTES_PER_SEC) * 1000;
        const paceMultiplier = queuedMs > bufferTargets.softCatchupMs ? 1.03 : 1.0;
        pendingBytesBudget += (PCM16K_BYTES_PER_SEC * elapsedMs * paceMultiplier) / 1000;

        const targetSlice = Math.min(
          PACER_MAX_SLICE_BYTES,
          Math.floor(pendingBytesBudget),
          pendingPcm16k.length
        ) & ~1;

        if (targetSlice < 640) return; // Wait for at least 20ms of audio

        pendingBytesBudget = Math.max(0, pendingBytesBudget - targetSlice);
        const chunk = pendingPcm16k.subarray(0, targetSlice);
        pendingPcm16k = pendingPcm16k.subarray(targetSlice);

        const chunkMs = (targetSlice / PCM16K_BYTES_PER_SEC) * 1000;
        const rms = computePcmRms(chunk);
        if (rms > 0.012) {
          speechFedSinceOutputMs += chunkMs;
        }

        try {
          activeSession.sendRealtimeInput({
            audio: {
              data: chunk.toString('base64'),
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // Session closed mid-send; trigger immediate recovery
          void openAndActivateLiveSession('recover');
        }
      }, PACER_TICK_MS);

      // Proactive 4.5-min make-before-break rotation + conservative 35s stall watchdog
      watchdogIntervalId = setInterval(() => {
        if (isClosed || isRotatingSession) return;
        const now = Date.now();
        const sessionAgeMs = activeSessionOpenedAt > 0 ? now - activeSessionOpenedAt : 0;

        if (!activeSession) {
          void openAndActivateLiveSession('recover');
          return;
        }

        if (sessionAgeMs >= PROACTIVE_SESSION_ROTATE_MS) {
          void openAndActivateLiveSession('rotate');
          return;
        }

        if (speechFedSinceOutputMs >= WATCHDOG_STALL_SPEECH_MS) {
          speechFedSinceOutputMs = 0;
          void openAndActivateLiveSession('recover');
        }
      }, 2000);

      // SSE keepalive comment every 12 seconds so reverse proxies never drop the stream
      heartbeatIntervalId = setInterval(() => {
        if (isClosed) return;
        try {
          res.write(': heartbeat\n\n');
        } catch {
          cleanup();
        }
      }, 12_000);

      // Fetch first live segment immediately, then schedule adaptive fast polls
      const scheduleNextPoll = () => {
        if (isClosed) return;
        pollTimerId = setTimeout(async () => {
          await pollLiveSegments();
          scheduleNextPoll();
        }, bufferTargets.pollIntervalMs);
      };

      await pollLiveSegments();
      scheduleNextPoll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка подключения к аудиопотоку';
      sendSse('error', { message: msg });
      cleanup();
      res.end();
    }
  });

  /**
   * POST /api/translate-audio
   * Accepts an internal audio buffer captured directly from the HTMLVideoElement
   * (for non-HLS MP4/WebM streams), extracts 16kHz PCM via ffmpeg, and translates
   * into ANY target language via gemini-3.5-live-translate-preview.
   */
  app.post('/api/translate-audio', async (req, res) => {
    const {
      audioBase64,
      sourceLanguage = 'AUTO',
      targetLanguageCode = 'ru',
      channelName = 'IPTV Stream',
    } = req.body ?? {};

    const targetLang = getTargetLanguageByCode(targetLanguageCode);
    const ai = getAiClient();
    if (!ai || !audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Missing audioBase64 or API key' });
      return;
    }

    try {
      const mediaBuf = Buffer.from(audioBase64, 'base64');
      const pcm16k = await extractPcm16kFromMediaBuffer(mediaBuf);
      if (pcm16k.length < 1600) {
        res.json({
          originalText: '',
          translatedText: '',
          russianText: '',
          targetLanguageCode: targetLang.code,
          targetLanguageLabel: targetLang.shortCode,
          audioWavBase64: null,
          timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
        });
        return;
      }

      const result = await translatePcm16kBufferOnce(ai, pcm16k, targetLang.code);
      res.json({
        originalText: result.originalText,
        translatedText: result.translatedText,
        russianText: result.translatedText,
        sourceLanguage,
        targetLanguageCode: targetLang.code,
        targetLanguageLabel: targetLang.shortCode,
        channelName,
        audioWavBase64: result.audioWavBase64,
        timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Audio translation failed';
      res.status(500).json({ error: msg });
    }
  });

  /**
   * POST /api/translate-custom-text
   * Translates and voices a user-typed foreign test phrase into ANY target language:
   * 1. Generates spoken audio of the phrase via gemini-3.8-flash-tts
   * 2. Converts to 16kHz PCM via ffmpeg and runs through gemini-3.5-live-translate-preview
   *    targeting targetLanguageCode.
   */
  app.post('/api/translate-custom-text', async (req, res) => {
    const {
      originalText,
      sourceLanguage = 'AUTO',
      targetLanguageCode = 'ru',
      channelName = 'IPTV Channel',
      voiceName = 'Kore',
    } = req.body ?? {};

    if (!originalText || typeof originalText !== 'string') {
      res.status(400).json({ error: 'Empty originalText' });
      return;
    }

    const targetLang = getTargetLanguageByCode(targetLanguageCode);
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({ error: 'API key missing' });
      return;
    }

    try {
      const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const selectedVoice = validVoices.includes(voiceName) ? voiceName : 'Kore';

      const ttsInputResp = await ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: originalText }],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const wavB64 = ttsInputResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!wavB64) {
        throw new Error('Failed to synthesize input phrase');
      }

      const pcm16k = await extractPcm16kFromMediaBuffer(Buffer.from(wavB64, 'base64'));
      const translated = await translatePcm16kBufferOnce(ai, pcm16k, targetLang.code);

      res.json({
        originalText: translated.originalText || originalText,
        translatedText: translated.translatedText || originalText,
        russianText: translated.translatedText || originalText,
        sourceLanguage,
        targetLanguageCode: targetLang.code,
        targetLanguageLabel: targetLang.shortCode,
        channelName,
        audioWavBase64: translated.audioWavBase64 || wavB64,
        timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Custom phrase translation error';
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vitePromise = createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IVVO Server running on http://0.0.0.0:${PORT} (ffmpeg: ${FFMPEG_BIN})`);
  });
}

startServer();
