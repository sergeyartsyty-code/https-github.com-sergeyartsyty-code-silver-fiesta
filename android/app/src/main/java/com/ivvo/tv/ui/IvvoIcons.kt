package com.ivvo.tv.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/**
 * Lightweight inline Material-style vector icons so we never depend on the huge
 * 30MB `material-icons-extended` artifact that slows down Android Studio and Gradle.
 */
object IvvoIcons {
    val Tv: ImageVector by lazy {
        icon("Tv") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(3f, 7f)
                horizontalLineTo(21f)
                verticalLineTo(18f)
                horizontalLineTo(3f)
                close()
                moveTo(8f, 21f)
                horizontalLineTo(16f)
                moveTo(12f, 18f)
                verticalLineTo(21f)
            }
        }
    }

    val Translate: ImageVector by lazy {
        icon("Translate") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 6f)
                horizontalLineTo(12f)
                moveTo(8f, 4f)
                verticalLineTo(6f)
                moveTo(11f, 6f)
                curveTo(10.2f, 9.8f, 7.8f, 13f, 4.5f, 14.5f)
                moveTo(6.5f, 9.5f)
                curveTo(7.8f, 11.4f, 9.4f, 13f, 11.5f, 14.2f)
                moveTo(13f, 19f)
                lineTo(16.5f, 10f)
                lineTo(20f, 19f)
                moveTo(14.2f, 16f)
                horizontalLineTo(18.8f)
            }
        }
    }

    val PlayArrow: ImageVector by lazy {
        icon("PlayArrow") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(7f, 5f)
                lineTo(19f, 12f)
                lineTo(7f, 19f)
                close()
            }
        }
    }

    val Pause: ImageVector by lazy {
        icon("Pause") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(6f, 5f)
                horizontalLineTo(10f)
                verticalLineTo(19f)
                horizontalLineTo(6f)
                close()
                moveTo(14f, 5f)
                horizontalLineTo(18f)
                verticalLineTo(19f)
                horizontalLineTo(14f)
                close()
            }
        }
    }

    val Stop: ImageVector by lazy {
        icon("Stop") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(6f, 6f)
                horizontalLineTo(18f)
                verticalLineTo(18f)
                horizontalLineTo(6f)
                close()
            }
        }
    }

    val SkipPrevious: ImageVector by lazy {
        icon("SkipPrevious") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(6f, 6f)
                horizontalLineTo(8.5f)
                verticalLineTo(18f)
                horizontalLineTo(6f)
                close()
                moveTo(18f, 6f)
                lineTo(10f, 12f)
                lineTo(18f, 18f)
                close()
            }
        }
    }

    val SkipNext: ImageVector by lazy {
        icon("SkipNext") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(15.5f, 6f)
                horizontalLineTo(18f)
                verticalLineTo(18f)
                horizontalLineTo(15.5f)
                close()
                moveTo(6f, 6f)
                lineTo(14f, 12f)
                lineTo(6f, 18f)
                close()
            }
        }
    }

    val VolumeUp: ImageVector by lazy {
        icon("VolumeUp") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 9.5f)
                horizontalLineTo(8f)
                lineTo(13f, 5.5f)
                verticalLineTo(18.5f)
                lineTo(8f, 14.5f)
                horizontalLineTo(4f)
                close()
                moveTo(16.5f, 8.8f)
                curveTo(17.8f, 10.3f, 17.8f, 13.7f, 16.5f, 15.2f)
                moveTo(19.2f, 6.2f)
                curveTo(21.4f, 9f, 21.4f, 15f, 19.2f, 17.8f)
            }
        }
    }

    val VolumeOff: ImageVector by lazy {
        icon("VolumeOff") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 9.5f)
                horizontalLineTo(8f)
                lineTo(13f, 5.5f)
                verticalLineTo(18.5f)
                lineTo(8f, 14.5f)
                horizontalLineTo(4f)
                close()
                moveTo(16.5f, 9f)
                lineTo(20.5f, 15f)
                moveTo(20.5f, 9f)
                lineTo(16.5f, 15f)
            }
        }
    }

    val Fullscreen: ImageVector by lazy {
        icon("Fullscreen") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 9f)
                verticalLineTo(4f)
                horizontalLineTo(9f)
                moveTo(15f, 4f)
                horizontalLineTo(20f)
                verticalLineTo(9f)
                moveTo(20f, 15f)
                verticalLineTo(20f)
                horizontalLineTo(15f)
                moveTo(9f, 20f)
                horizontalLineTo(4f)
                verticalLineTo(15f)
            }
        }
    }

    val FullscreenExit: ImageVector by lazy {
        icon("FullscreenExit") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(9f, 4f)
                verticalLineTo(9f)
                horizontalLineTo(4f)
                moveTo(20f, 9f)
                horizontalLineTo(15f)
                verticalLineTo(4f)
                moveTo(15f, 20f)
                verticalLineTo(15f)
                horizontalLineTo(20f)
                moveTo(4f, 15f)
                horizontalLineTo(9f)
                verticalLineTo(20f)
            }
        }
    }

    val Subtitles: ImageVector by lazy {
        icon("Subtitles") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(3f, 5f)
                horizontalLineTo(21f)
                verticalLineTo(19f)
                horizontalLineTo(3f)
                close()
                moveTo(6f, 12f)
                horizontalLineTo(11f)
                moveTo(14f, 12f)
                horizontalLineTo(18f)
                moveTo(6f, 15.5f)
                horizontalLineTo(15f)
            }
        }
    }

    val SubtitlesOff: ImageVector by lazy {
        icon("SubtitlesOff") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(3f, 5f)
                horizontalLineTo(21f)
                verticalLineTo(19f)
                horizontalLineTo(3f)
                close()
                moveTo(4f, 4f)
                lineTo(20f, 20f)
            }
        }
    }

    val Tune: ImageVector by lazy {
        icon("Tune") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round
            ) {
                moveTo(4f, 7f)
                horizontalLineTo(20f)
                moveTo(4f, 12f)
                horizontalLineTo(20f)
                moveTo(4f, 17f)
                horizontalLineTo(20f)
                moveTo(9f, 5f)
                verticalLineTo(9f)
                moveTo(15f, 10f)
                verticalLineTo(14f)
                moveTo(10f, 15f)
                verticalLineTo(19f)
            }
        }
    }

    val Search: ImageVector by lazy {
        icon("Search") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round
            ) {
                moveTo(11f, 4f)
                arcTo(7f, 7f, 0f, true, false, 11f, 18f)
                arcTo(7f, 7f, 0f, true, false, 11f, 4f)
                moveTo(16.2f, 16.2f)
                lineTo(20.5f, 20.5f)
            }
        }
    }

    val Refresh: ImageVector by lazy {
        icon("Refresh") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(20f, 11f)
                arcTo(8f, 8f, 0f, true, false, 17.6f, 17.5f)
                moveTo(20f, 5f)
                verticalLineTo(11f)
                horizontalLineTo(14f)
            }
        }
    }

    val Close: ImageVector by lazy {
        icon("Close") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round
            ) {
                moveTo(6f, 6f)
                lineTo(18f, 18f)
                moveTo(18f, 6f)
                lineTo(6f, 18f)
            }
        }
    }

    val Check: ImageVector by lazy {
        icon("Check") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.4f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(5f, 12.5f)
                lineTo(9.5f, 17f)
                lineTo(19f, 7.5f)
            }
        }
    }

    val Pip: ImageVector by lazy {
        icon("Pip") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(3f, 5f)
                horizontalLineTo(21f)
                verticalLineTo(19f)
                horizontalLineTo(3f)
                close()
                moveTo(12f, 12f)
                horizontalLineTo(18.5f)
                verticalLineTo(16.5f)
                horizontalLineTo(12f)
                close()
            }
        }
    }

    val LockOpen: ImageVector by lazy {
        icon("LockOpen") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(5f, 11f)
                horizontalLineTo(19f)
                verticalLineTo(20f)
                horizontalLineTo(5f)
                close()
                moveTo(8f, 11f)
                verticalLineTo(7f)
                arcTo(4f, 4f, 0f, true, true, 15.5f, 5.5f)
            }
        }
    }

    val Add: ImageVector by lazy {
        icon("Add") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round
            ) {
                moveTo(12f, 5f)
                verticalLineTo(19f)
                moveTo(5f, 12f)
                horizontalLineTo(19f)
            }
        }
    }

    val Delete: ImageVector by lazy {
        icon("Delete") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 7f)
                horizontalLineTo(20f)
                moveTo(9f, 7f)
                verticalLineTo(4.5f)
                horizontalLineTo(15f)
                verticalLineTo(7f)
                moveTo(6.5f, 7f)
                lineTo(7.5f, 19.5f)
                horizontalLineTo(16.5f)
                lineTo(17.5f, 7f)
                moveTo(10f, 11f)
                verticalLineTo(16f)
                moveTo(14f, 11f)
                verticalLineTo(16f)
            }
        }
    }

    val PlaylistAdd: ImageVector by lazy {
        icon("PlaylistAdd") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(4f, 7f)
                horizontalLineTo(16f)
                moveTo(4f, 12f)
                horizontalLineTo(16f)
                moveTo(4f, 17f)
                horizontalLineTo(11f)
                moveTo(17f, 14f)
                verticalLineTo(20f)
                moveTo(14f, 17f)
                horizontalLineTo(20f)
            }
        }
    }

    val UploadFile: ImageVector by lazy {
        icon("UploadFile") {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round
            ) {
                moveTo(6f, 3f)
                horizontalLineTo(14f)
                lineTo(18f, 7f)
                verticalLineTo(21f)
                horizontalLineTo(6f)
                close()
                moveTo(12f, 17f)
                verticalLineTo(11f)
                moveTo(9f, 13.5f)
                lineTo(12f, 10.5f)
                lineTo(15f, 13.5f)
            }
        }
    }

    private fun icon(
        name: String,
        block: ImageVector.Builder.() -> Unit
    ): ImageVector = ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f
    ).apply(block).build()
}
