package com.swasthsetu.asha.ui.components

import android.content.Context
import android.provider.Settings
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.swasthsetu.asha.R
import com.swasthsetu.asha.ui.theme.DarkGreen
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

internal const val BRAND_SPLASH_TIMELINE_MS = 6050f

private const val VIEWBOX_WIDTH = 240f
private const val VIEWBOX_HEIGHT = 270f
private const val HELIX_CX = 120f
private const val HELIX_Y_TOP = 82f
private const val HELIX_Y_BOT = 239f
private const val HELIX_THETA_START = -1.1309733552923256f
private const val HELIX_THETA_SPAN = 10.995574287564276f
private const val HELIX_AMP_BASE = 34.5f

private val WHITESPACE_REGEX = Regex("\\s+")

private const val FINAL_SWASTHA_RIBBON_D =
  "M 94.15 80.60 L 93.03 82.64 L 92.85 84.55 L 93.56 86.14 L 94.45 87.81 L 95.58 89.47 " +
    "L 96.95 91.05 L 98.57 92.50 L 100.39 93.75 L 102.39 94.79 L 104.50 95.63 L 106.71 96.32 " +
    "L 108.97 96.89 L 110.92 98.14 L 112.94 99.38 L 115.01 100.60 L 117.15 101.81 L 119.33 103.02 " +
    "L 121.54 104.22 L 123.77 105.42 L 126.02 106.62 L 128.27 107.77 L 130.55 108.74 L 132.67 109.68 " +
    "L 134.67 110.63 L 136.60 111.58 L 138.42 112.52 L 140.13 113.44 L 141.71 114.35 L 143.14 115.24 " +
    "L 144.43 116.11 L 145.56 116.94 L 146.52 117.72 L 147.30 118.45 L 147.90 119.10 L 148.32 119.64 " +
    "L 148.58 120.07 L 148.70 120.36 L 148.74 120.51 L 148.74 120.57 L 148.73 120.60 L 148.71 120.68 " +
    "L 148.63 120.87 L 148.45 121.20 L 148.12 121.66 L 147.63 122.23 L 146.96 122.89 L 146.11 123.63 " +
    "L 145.08 124.41 L 143.89 125.24 L 142.54 126.10 L 141.05 126.98 L 139.42 127.89 L 137.67 128.80 " +
    "L 135.80 129.73 L 133.83 130.67 L 131.77 131.61 L 129.63 132.57 L 127.43 133.52 L 125.17 134.49 " +
    "L 122.86 135.45 L 120.52 136.43 L 118.15 137.40 L 115.78 138.38 L 113.41 139.37 L 111.04 140.35 " +
    "L 108.70 141.35 L 106.40 142.34 L 104.13 143.35 L 101.91 144.36 L 99.76 145.37 L 97.67 146.40 " +
    "L 95.66 147.44 L 93.74 148.49 L 91.90 149.56 L 90.15 150.65 L 88.51 151.77 L 86.96 152.93 " +
    "L 85.52 154.14 L 84.19 155.41 L 82.98 156.77 L 81.90 158.24 L 80.98 159.83 L 80.25 161.57 " +
    "L 79.79 163.44 L 79.62 165.38 L 79.78 167.32 L 80.23 169.19 L 80.95 170.93 L 81.86 172.53 " +
    "L 82.94 174.00 L 84.15 175.36 L 85.47 176.63 L 86.91 177.83 L 88.45 178.99 L 90.09 180.10 " +
    "L 91.83 181.19 L 93.67 182.25 L 95.59 183.30 L 97.60 184.33 L 99.68 185.35 L 101.83 186.36 " +
    "L 104.04 187.37 L 106.31 188.37 L 108.62 189.36 L 110.96 190.35 L 113.32 191.33 L 115.70 192.31 " +
    "L 118.07 193.28 L 120.44 194.26 L 122.78 195.22 L 125.09 196.19 L 127.36 197.15 L 129.57 198.10 " +
    "L 131.72 199.05 L 133.76 199.98 L 135.64 200.89 L 137.36 201.78 L 138.93 202.67 L 140.35 203.52 " +
    "L 141.59 204.35 L 142.66 205.14 L 143.54 205.87 L 144.23 206.54 L 144.73 207.11 L 144.99 207.62 " +
    "L 145.21 207.93 L 145.36 208.12 L 145.48 208.24 L 145.58 208.35 L 145.67 208.52 L 145.70 208.82 " +
    "L 145.64 209.26 L 145.45 209.85 L 145.11 210.55 L 144.61 211.35 L 143.96 212.23 L 143.16 213.16 " +
    "L 142.22 214.14 L 141.15 215.16 L 139.97 216.21 L 138.70 217.27 L 137.33 218.36 L 135.90 219.46 " +
    "L 134.40 220.57 L 132.85 221.69 L 131.27 222.82 L 129.67 223.95 L 128.05 225.10 L 126.43 226.25 " +
    "L 124.82 227.40 L 123.23 228.56 L 121.68 229.72 L 120.16 230.88 L 118.70 232.04 L 117.27 233.18 " +
    "L 115.82 234.17 L 114.43 235.17 L 113.12 236.17 L 111.89 237.18 L 110.75 238.17 " +
    "Q 111.48 239.00 112.21 239.83 L 113.31 238.86 L 114.48 237.90 L 115.74 236.94 L 117.08 235.98 " +
    "L 118.50 235.01 L 120.07 234.18 L 121.72 233.38 L 123.41 232.58 L 125.14 231.78 L 126.90 230.98 " +
    "L 128.69 230.17 L 130.49 229.35 L 132.30 228.53 L 134.10 227.71 L 135.89 226.88 L 137.67 226.03 " +
    "L 139.41 225.18 L 141.12 224.32 L 142.79 223.44 L 144.40 222.54 L 145.95 221.63 L 147.44 220.68 " +
    "L 148.86 219.70 L 150.20 218.67 L 151.46 217.59 L 152.62 216.43 L 153.69 215.17 L 154.63 213.79 " +
    "L 155.41 212.27 L 156.00 210.60 L 156.32 208.81 L 156.35 206.96 L 156.08 205.11 L 155.52 203.34 " +
    "L 154.71 201.69 L 153.60 200.24 L 152.42 198.85 L 151.11 197.55 L 149.68 196.32 L 148.13 195.15 " +
    "L 146.46 194.01 L 144.68 192.91 L 142.79 191.83 L 140.78 190.76 L 138.64 189.71 L 136.43 188.68 " +
    "L 134.18 187.66 L 131.89 186.65 L 129.56 185.65 L 127.21 184.65 L 124.84 183.66 L 122.47 182.67 " +
    "L 120.11 181.68 L 117.76 180.70 L 115.45 179.72 L 113.18 178.74 L 110.96 177.77 L 108.80 176.81 " +
    "L 106.72 175.85 L 104.73 174.90 L 102.84 173.96 L 101.06 173.03 L 99.40 172.11 L 97.87 171.21 " +
    "L 96.48 170.34 L 95.25 169.49 L 94.19 168.68 L 93.29 167.92 L 92.58 167.23 L 92.05 166.63 " +
    "L 91.69 166.13 L 91.49 165.77 L 91.40 165.55 L 91.38 165.45 L 91.38 165.43 L 91.39 165.41 " +
    "L 91.41 165.32 L 91.51 165.09 L 91.73 164.73 L 92.10 164.23 L 92.65 163.63 L 93.37 162.94 " +
    "L 94.28 162.18 L 95.35 161.38 L 96.59 160.54 L 97.99 159.67 L 99.53 158.77 L 101.19 157.86 " +
    "L 102.98 156.94 L 104.88 156.00 L 106.88 155.06 L 108.97 154.10 L 111.13 153.14 L 113.35 152.18 " +
    "L 115.63 151.21 L 117.94 150.23 L 120.29 149.26 L 122.66 148.27 L 125.03 147.29 L 127.40 146.30 " +
    "L 129.75 145.30 L 132.08 144.30 L 134.38 143.30 L 136.62 142.29 L 138.82 141.27 L 140.94 140.24 " +
    "L 143.00 139.21 L 144.98 138.16 L 146.87 137.10 L 148.67 136.02 L 150.38 134.92 L 151.99 133.79 " +
    "L 153.49 132.61 L 154.89 131.38 L 156.17 130.08 L 157.33 128.69 L 158.35 127.19 L 159.20 125.55 " +
    "L 159.83 123.78 L 160.19 121.90 L 160.24 119.97 L 159.98 118.06 L 159.43 116.26 L 158.64 114.58 " +
    "L 157.67 113.04 L 156.55 111.63 L 155.31 110.31 L 153.95 109.08 L 152.48 107.90 L 150.91 106.77 " +
    "L 149.24 105.67 L 147.47 104.60 L 145.60 103.54 L 143.65 102.51 L 141.62 101.48 L 139.52 100.47 " +
    "L 137.32 99.45 L 135.00 98.44 L 132.63 97.44 L 130.23 96.63 L 127.83 95.86 L 125.45 95.10 " +
    "L 123.11 94.34 L 120.82 93.58 L 118.59 92.82 L 116.43 92.06 L 114.34 91.30 L 112.35 90.53 " +
    "L 110.85 89.04 L 109.48 87.61 L 108.23 86.26 L 107.08 85.03 L 105.99 83.91 L 104.94 82.90 " +
    "L 103.89 81.96 L 102.85 81.07 L 101.84 80.21 L 100.92 79.38 L 99.37 79.03 L 97.15 79.00 " +
    "Q 93.78 76.27 94.15 80.60 Z"

private const val FINAL_SETHU_RIBBON_D =
  "M 143.02 79.10 L 141.01 79.25 L 139.58 79.70 L 138.67 80.58 L 137.67 81.48 L 136.63 82.42 " +
    "L 135.56 83.40 L 134.47 84.44 L 133.33 85.57 L 132.12 86.78 L 130.81 88.09 L 129.39 89.46 " +
    "L 127.84 90.88 L 125.85 91.69 L 123.78 92.48 L 121.62 93.28 L 119.40 94.07 L 117.12 94.86 " +
    "L 114.79 95.66 L 112.42 96.45 L 110.03 97.25 L 107.64 98.09 L 105.28 99.08 L 102.97 100.09 " +
    "L 100.79 101.11 L 98.69 102.12 L 96.67 103.14 L 94.74 104.17 L 92.90 105.21 L 91.15 106.27 " +
    "L 89.50 107.35 L 87.95 108.47 L 86.52 109.62 L 85.20 110.83 L 83.99 112.10 L 82.92 113.46 " +
    "L 81.99 114.93 L 81.25 116.51 L 80.73 118.22 L 80.48 120.01 L 80.53 121.82 L 80.87 123.59 " +
    "L 81.47 125.26 L 82.28 126.81 L 83.25 128.25 L 84.37 129.59 L 85.62 130.84 L 86.98 132.04 " +
    "L 88.45 133.19 L 90.03 134.31 L 91.71 135.39 L 93.50 136.46 L 95.37 137.51 L 97.34 138.55 " +
    "L 99.38 139.58 L 101.50 140.60 L 103.69 141.61 L 105.93 142.62 L 108.21 143.62 L 110.54 144.62 " +
    "L 112.89 145.61 L 115.26 146.60 L 117.63 147.58 L 119.99 148.57 L 122.34 149.54 L 124.66 150.52 " +
    "L 126.94 151.49 L 129.17 152.46 L 131.34 153.42 L 133.43 154.38 L 135.44 155.33 L 137.35 156.27 " +
    "L 139.16 157.20 L 140.84 158.12 L 142.40 159.02 L 143.82 159.91 L 145.08 160.77 L 146.19 161.60 " +
    "L 147.13 162.38 L 147.89 163.11 L 148.48 163.76 L 148.89 164.31 L 149.16 164.76 L 149.29 165.08 " +
    "L 149.35 165.29 L 149.37 165.43 L 149.36 165.57 L 149.31 165.78 L 149.18 166.10 L 148.93 166.54 " +
    "L 148.53 167.09 L 147.95 167.75 L 147.20 168.47 L 146.27 169.26 L 145.18 170.09 L 143.92 170.95 " +
    "L 142.51 171.84 L 140.97 172.75 L 139.29 173.68 L 137.49 174.61 L 135.59 175.56 L 133.59 176.51 " +
    "L 131.50 177.48 L 129.34 178.44 L 127.11 179.41 L 124.84 180.39 L 122.52 181.37 L 120.17 182.35 " +
    "L 117.81 183.34 L 115.44 184.33 L 113.07 185.32 L 110.72 186.31 L 108.40 187.31 L 106.11 188.32 " +
    "L 103.87 189.33 L 101.66 190.35 L 99.55 191.40 L 97.56 192.45 L 95.68 193.52 L 93.92 194.61 " +
    "L 92.28 195.72 L 90.76 196.88 L 89.36 198.07 L 88.09 199.33 L 86.96 200.67 L 85.97 202.11 " +
    "L 85.21 203.66 L 84.67 205.33 L 84.41 207.05 L 84.43 208.78 L 84.73 210.45 L 85.27 212.02 " +
    "L 86.00 213.47 L 86.89 214.79 L 87.90 216.01 L 89.02 217.15 L 90.24 218.22 L 91.54 219.24 " +
    "L 92.93 220.22 L 94.39 221.17 L 95.91 222.10 L 97.50 223.01 L 99.14 223.90 L 100.83 224.78 " +
    "L 102.56 225.65 L 104.32 226.51 L 106.10 227.36 L 107.89 228.21 L 109.68 229.05 L 111.47 229.89 " +
    "L 113.24 230.73 L 114.99 231.56 L 116.71 232.38 L 118.39 233.21 L 120.02 234.03 L 121.56 234.92 " +
    "L 122.97 235.89 L 124.32 236.86 L 125.58 237.82 L 126.76 238.78 L 127.86 239.75 " +
    "Q 128.52 239.00 129.18 238.25 L 128.05 237.26 L 126.82 236.25 L 125.51 235.25 L 124.12 234.26 " +
    "L 122.67 233.26 L 121.21 232.19 L 119.73 231.05 L 118.20 229.92 L 116.63 228.78 L 115.03 227.65 " +
    "L 113.41 226.52 L 111.78 225.40 L 110.15 224.28 L 108.53 223.16 L 106.93 222.05 L 105.37 220.95 " +
    "L 103.86 219.86 L 102.40 218.78 L 101.02 217.71 L 99.72 216.65 L 98.51 215.62 L 97.42 214.60 " +
    "L 96.44 213.62 L 95.60 212.68 L 94.91 211.79 L 94.36 210.96 L 93.97 210.22 L 93.73 209.58 " +
    "L 93.62 209.06 L 93.61 208.67 L 93.67 208.38 L 93.76 208.15 L 93.89 207.91 L 94.06 207.61 " +
    "L 94.33 207.21 L 94.71 206.68 L 95.26 206.06 L 95.99 205.35 L 96.90 204.59 L 98.00 203.78 " +
    "L 99.27 202.93 L 100.71 202.05 L 102.30 201.16 L 104.04 200.25 L 105.93 199.34 L 107.98 198.40 " +
    "L 110.14 197.44 L 112.35 196.49 L 114.62 195.52 L 116.94 194.56 L 119.28 193.59 L 121.65 192.61 " +
    "L 124.03 191.64 L 126.40 190.66 L 128.76 189.67 L 131.10 188.69 L 133.40 187.70 L 135.66 186.70 " +
    "L 137.86 185.70 L 140.00 184.69 L 142.07 183.67 L 144.06 182.65 L 145.97 181.61 L 147.78 180.56 " +
    "L 149.50 179.48 L 151.12 178.38 L 152.63 177.25 L 154.03 176.08 L 155.32 174.84 L 156.48 173.53 " +
    "L 157.51 172.12 L 158.39 170.60 L 159.06 168.96 L 159.49 167.20 L 159.63 165.38 L 159.48 163.56 " +
    "L 159.04 161.81 L 158.36 160.17 L 157.48 158.65 L 156.44 157.24 L 155.27 155.93 L 153.98 154.70 " +
    "L 152.57 153.52 L 151.06 152.38 L 149.44 151.28 L 147.71 150.20 L 145.90 149.14 L 143.99 148.10 " +
    "L 141.99 147.07 L 139.92 146.05 L 137.77 145.04 L 135.56 144.03 L 133.30 143.03 L 131.00 142.03 " +
    "L 128.66 141.04 L 126.30 140.06 L 123.93 139.07 L 121.56 138.09 L 119.20 137.12 L 116.85 136.14 " +
    "L 114.54 135.17 L 112.28 134.21 L 110.07 133.25 L 107.92 132.29 L 105.85 131.34 L 103.87 130.40 " +
    "L 102.00 129.46 L 100.23 128.54 L 98.58 127.63 L 97.07 126.73 L 95.70 125.86 L 94.48 125.01 " +
    "L 93.43 124.20 L 92.54 123.43 L 91.83 122.73 L 91.29 122.10 L 90.93 121.58 L 90.70 121.17 " +
    "L 90.59 120.88 L 90.54 120.68 L 90.53 120.53 L 90.55 120.36 L 90.62 120.10 L 90.79 119.72 " +
    "L 91.09 119.23 L 91.56 118.63 L 92.20 117.94 L 93.02 117.18 L 94.01 116.37 L 95.16 115.52 " +
    "L 96.47 114.64 L 97.93 113.74 L 99.53 112.82 L 101.25 111.89 L 103.09 110.95 L 105.03 109.99 " +
    "L 107.04 109.04 L 109.17 108.09 L 111.45 107.12 L 113.72 106.00 L 115.98 104.83 L 118.22 103.67 " +
    "L 120.45 102.50 L 122.63 101.32 L 124.78 100.14 L 126.86 98.96 L 128.89 97.76 L 130.84 96.54 " +
    "L 133.05 95.89 L 135.20 95.16 L 137.26 94.27 L 139.19 93.21 L 140.97 91.96 L 142.55 90.54 " +
    "L 143.90 89.00 L 145.03 87.39 L 145.93 85.78 L 146.66 84.24 L 146.59 82.42 L 145.67 80.50 " +
    "Q 145.85 76.97 143.02 79.10 Z"

private const val STAFF_CROWN_COLLAR_D = "M 111.5 37.5 Q 120 34.2 128.5 37.5 L 124.2 49.5 L 115.8 49.5 Z"
private const val STAFF_PILLAR_D = "M 116.2 47 L 123.8 47 L 122.0 241 L 120.7 256 L 119.3 256 L 118.0 241 Z"

private val WINGS_LEFT_D = listOf(
  "M 109 40 C 85 19, 46 10, 13 20 C 31 37, 67 40, 106 49 Z",
  "M 106 51 C 79 42, 47 38, 26 45 C 46 56, 76 58, 108 61 Z",
  "M 108 63 C 86 59, 65 59, 46 65 C 65 72, 88 71, 111 70 Z",
)

private val WINGS_RIGHT_D = listOf(
  "M 131 40 C 155 19, 194 10, 227 20 C 209 37, 173 40, 134 49 Z",
  "M 134 51 C 161 42, 193 38, 214 45 C 194 56, 164 58, 132 61 Z",
  "M 132 63 C 154 59, 175 59, 194 65 C 175 72, 152 71, 129 70 Z",
)

private val WING_VEINS_LEFT_D = listOf(
  "M 97.89 40.26 L 94.62 38.96 L 91.33 37.72 L 88.02 36.53 L 84.70 35.39 L 81.36 34.30 L 78.02 33.25 L 74.67 32.26 L 71.32 31.31 L 67.97 30.40 L 64.63 29.54 L 61.31 28.72 L 58.00 27.94 L 54.71 27.19 L 51.45 26.49 L 48.21 25.82 L 45.00 25.18 L 41.83 24.57 L 38.70 24.00 L 35.62 23.46 L 32.58 22.94 L 29.60 22.45 L 26.67 21.99 L 23.80 21.55 L 20.99 21.13",
  "M 98.12 54.29 L 95.15 53.76 L 92.18 53.24 L 89.22 52.74 L 86.26 52.26 L 83.31 51.80 L 80.37 51.36 L 77.44 50.93 L 74.54 50.51 L 71.65 50.11 L 68.78 49.73 L 65.94 49.36 L 63.12 49.00 L 60.34 48.66 L 57.59 48.33 L 54.87 48.01 L 52.19 47.70 L 49.56 47.41 L 46.96 47.12 L 44.41 46.85 L 41.91 46.59 L 39.46 46.34 L 37.07 46.09 L 34.73 45.86 L 32.45 45.63",
  "M 102.77 66.11 L 100.53 66.00 L 98.30 65.90 L 96.08 65.82 L 93.86 65.74 L 91.65 65.67 L 89.45 65.61 L 87.26 65.56 L 85.07 65.51 L 82.90 65.47 L 80.74 65.43 L 78.58 65.40 L 76.44 65.38 L 74.31 65.35 L 72.19 65.33 L 70.08 65.31 L 67.99 65.29 L 65.91 65.28 L 63.84 65.26 L 61.79 65.24 L 59.76 65.22 L 57.74 65.20 L 55.74 65.18 L 53.75 65.15 L 51.79 65.12",
)

private val WING_VEINS_RIGHT_D = listOf(
  "M 142.11 40.26 L 145.38 38.96 L 148.67 37.72 L 151.98 36.53 L 155.30 35.39 L 158.64 34.30 L 161.98 33.25 L 165.33 32.26 L 168.68 31.31 L 172.03 30.40 L 175.37 29.54 L 178.69 28.72 L 182.00 27.94 L 185.29 27.19 L 188.55 26.49 L 191.79 25.82 L 195.00 25.18 L 198.17 24.57 L 201.30 24.00 L 204.38 23.46 L 207.42 22.94 L 210.40 22.45 L 213.33 21.99 L 216.20 21.55 L 219.01 21.13",
  "M 141.88 54.29 L 144.85 53.76 L 147.82 53.24 L 150.78 52.74 L 153.74 52.26 L 156.69 51.80 L 159.63 51.36 L 162.56 50.93 L 165.46 50.51 L 168.35 50.11 L 171.22 49.73 L 174.06 49.36 L 176.88 49.00 L 179.66 48.66 L 182.41 48.33 L 185.13 48.01 L 187.81 47.70 L 190.44 47.41 L 193.04 47.12 L 195.59 46.85 L 198.09 46.59 L 200.54 46.34 L 202.93 46.09 L 205.27 45.86 L 207.55 45.63",
  "M 137.23 66.11 L 139.47 66.00 L 141.70 65.90 L 143.92 65.82 L 146.14 65.74 L 148.35 65.67 L 150.55 65.61 L 152.74 65.56 L 154.93 65.51 L 157.10 65.47 L 159.26 65.43 L 161.42 65.40 L 163.56 65.38 L 165.69 65.35 L 167.81 65.33 L 169.92 65.31 L 172.01 65.29 L 174.09 65.28 L 176.16 65.26 L 178.21 65.24 L 180.24 65.22 L 182.26 65.20 L 184.26 65.18 L 186.25 65.15 L 188.21 65.12",
)

private data class CrossingZone(val y: Float, val frontIsSwastha: Boolean)

private val CROSSINGS = listOf(
  CrossingZone(98.15f, frontIsSwastha = true),
  CrossingZone(143.01f, frontIsSwastha = false),
  CrossingZone(187.86f, frontIsSwastha = true),
  CrossingZone(232.72f, frontIsSwastha = false),
)

private class HelixSample {
  var x = 0f
  var y = 0f
  var z = 0f
  var u = 0f
  var dHead = 0f
}

internal data class WingMotionState(
  val opacity: Float,
  val tx: Float,
  val ty: Float,
  val deg: Float,
  val sx: Float,
  val sy: Float,
)

internal data class EmblemRevealState(
  val seedOpacity: Float,
  val seedScale: Float,
  val haloScale: Float,
  val snakeOpacity: Float,
  val staffOpacity: Float,
  val staffY: Float,
  val floorShadowOpacity: Float,
  val floorShadowScale: Float,
  val wings: List<WingMotionState>,
  val assemblyScale: Float,
  val auraOpacity: Float,
  val auraScale: Float,
  val sDiv: Float,
  val sWord: Float,
  val sTag: Float,
)

private fun clampf(v: Float, lo: Float, hi: Float): Float = min(hi, max(lo, v))

private fun smoothstep(edge0: Float, edge1: Float, x: Float): Float {
  val t = clampf((x - edge0) / (edge1 - edge0), 0f, 1f)
  return t * t * (3f - 2f * t)
}

private fun easeOutCubic(t: Float): Float {
  val u = 1f - t
  return 1f - u * u * u
}

private fun easeInOutSine(t: Float): Float = -(cos(PI.toFloat() * t) - 1f) * 0.5f

private fun easeOutQuart(t: Float): Float {
  val u = 1f - t
  return 1f - u * u * u * u
}

private fun easeOutBackSoft(t: Float): Float {
  val c1 = 1.05f
  val c3 = c1 + 1f
  val u = t - 1f
  return 1f + c3 * u * u * u + c1 * u * u
}

internal fun computeEmblemRevealState(tMs: Float): EmblemRevealState {
  val seedAppear = clampf(tMs / 180f, 0f, 1f)
  val seedFadeOut = 1f - smoothstep(320f, 760f, tMs)
  val seedOpacity = if (tMs < 780f) seedAppear * seedFadeOut else 0f
  val seedScale = if (tMs < 220f) {
    0.2f + 0.95f * easeOutCubic(clampf(tMs / 220f, 0f, 1f))
  } else {
    1.15f - 0.45f * smoothstep(220f, 780f, tMs)
  }
  val haloScale = if (tMs < 780f) {
    0.5f + 1.5f * easeOutQuart(clampf(tMs / 780f, 0f, 1f))
  } else {
    1f
  }

  val climbLinear = clampf((tMs - 120f) / 2960f, 0f, 1f)
  val s = easeInOutSine(climbLinear)
  val snakeOpacity = if (s <= 0.005f) 0f else clampf(s / 0.04f, 0f, 1f)

  val s3 = clampf((tMs - 3200f) / 840f, 0f, 1f)
  val staffOpacity = if (s3 <= 0f) 0f else clampf(s3 / 0.18f, 0f, 1f)
  val staffY = if (s3 <= 0f) -255f else -255f * (1f - easeOutBackSoft(s3))

  val floorP = clampf((tMs - 3680f) / 480f, 0f, 1f)
  val floorShadowOpacity = floorP * 0.42f
  val floorShadowScale = 0.6f + 0.4f * easeOutCubic(floorP)

  val wings = listOf(0f, 60f, 120f).map { delayMs ->
    val sw = clampf((tMs - (4040f + delayMs)) / 680f, 0f, 1f)
    if (sw <= 0f) {
      WingMotionState(0f, -26f, -34f, 24f, 0.35f, 0.72f)
    } else {
      val ew = easeOutBackSoft(sw)
      WingMotionState(
        opacity = clampf(sw / 0.25f, 0f, 1f),
        tx = -26f * (1f - ew),
        ty = -34f * (1f - ew),
        deg = 24f * (1f - ew),
        sx = 0.35f + 0.65f * ew,
        sy = 0.72f + 0.28f * ew,
      )
    }
  }

  val s5 = clampf((tMs - 4800f) / 500f, 0f, 1f)
  val assemblyScale = if (s5 <= 0f || s5 >= 1f) 1f else 1f + 0.022f * sin(s5 * PI.toFloat())
  val auraOpacity = if (s5 <= 0f || s5 >= 1f) 0f else sin(s5 * PI.toFloat()) * 0.9f
  val auraScale = 0.72f + 0.48f * easeOutQuart(s5)

  val sDiv = easeOutCubic(clampf((tMs - 5160f) / 480f, 0f, 1f))
  val sWord = easeOutCubic(clampf((tMs - 5280f) / 580f, 0f, 1f))
  val sTag = easeOutCubic(clampf((tMs - 5480f) / 540f, 0f, 1f))

  return EmblemRevealState(
    seedOpacity = seedOpacity,
    seedScale = seedScale,
    haloScale = haloScale,
    snakeOpacity = snakeOpacity,
    staffOpacity = staffOpacity,
    staffY = staffY,
    floorShadowOpacity = floorShadowOpacity,
    floorShadowScale = floorShadowScale,
    wings = wings,
    assemblyScale = assemblyScale,
    auraOpacity = auraOpacity,
    auraScale = auraScale,
    sDiv = sDiv,
    sWord = sWord,
    sTag = sTag,
  )
}

private fun parseSvgPath(d: String): Path {
  val tokens = d.replace(",", " ").trim().split(WHITESPACE_REGEX)
  val path = Path()
  var i = 0
  var cmd = ""
  while (i < tokens.size) {
    val tok = tokens[i]
    if (tok == "M" || tok == "L" || tok == "Q" || tok == "C" || tok == "Z") {
      cmd = tok
      i++
      if (cmd == "Z") {
        path.close()
        continue
      }
    }
    when (cmd) {
      "M" -> {
        path.moveTo(tokens[i].toFloat(), tokens[i + 1].toFloat())
        i += 2
        cmd = "L"
      }
      "L" -> {
        path.lineTo(tokens[i].toFloat(), tokens[i + 1].toFloat())
        i += 2
      }
      "Q" -> {
        path.quadraticTo(
          tokens[i].toFloat(),
          tokens[i + 1].toFloat(),
          tokens[i + 2].toFloat(),
          tokens[i + 3].toFloat(),
        )
        i += 4
      }
      "C" -> {
        path.cubicTo(
          tokens[i].toFloat(),
          tokens[i + 1].toFloat(),
          tokens[i + 2].toFloat(),
          tokens[i + 3].toFloat(),
          tokens[i + 4].toFloat(),
          tokens[i + 5].toFloat(),
        )
        i += 6
      }
      else -> i++
    }
  }
  return path
}

private fun ampProfileFinal(u: Float): Float {
  val headEase = 0.78f + 0.22f * min(1.0f, u / 0.14f)
  val tailEase = if (u < 0.72f) 1.0f else 1.0f - 0.42f * ((u - 0.72f) / 0.28f).pow(1.25f)
  return HELIX_AMP_BASE * headEase * tailEase
}

private fun widthSwasthaBase(u: Float): Float {
  if (u < 0.015f) {
    val t = u / 0.015f
    return 3.4f + 6.4f * sin(t * PI.toFloat() * 0.5f)
  }
  if (u < 0.075f) {
    val t = (u - 0.015f) / 0.06f
    return 9.8f + 2.8f * sin(t * PI.toFloat()) - 2.6f * t
  }
  if (u < 0.13f) {
    val t = (u - 0.075f) / 0.055f
    return 7.2f + 4.0f * t
  }
  if (u > 0.78f) {
    val t = (u - 0.78f) / 0.22f
    return max(2.2f, 11.4f * (1.0f - t.pow(1.35f)))
  }
  return 11.2f + 0.6f * sin(((u - 0.13f) / 0.65f) * PI.toFloat())
}

private fun widthSethuBase(u: Float): Float {
  if (u < 0.015f) {
    val t = u / 0.015f
    return 3.0f + 5.6f * sin(t * PI.toFloat() * 0.5f)
  }
  if (u < 0.075f) {
    val t = (u - 0.015f) / 0.06f
    return 8.6f + 2.4f * sin(t * PI.toFloat()) - 2.2f * t
  }
  if (u < 0.13f) {
    val t = (u - 0.075f) / 0.055f
    return 6.4f + 3.4f * t
  }
  if (u > 0.78f) {
    val t = (u - 0.78f) / 0.22f
    return max(2.0f, 9.8f * (1.0f - t.pow(1.35f)))
  }
  return 9.8f + 0.5f * sin(((u - 0.13f) / 0.65f) * PI.toFloat())
}

private fun dynamicSnakeWidth(dHead: Float, u: Float, s: Float, isSwastha: Boolean): Float {
  val emergeScale = clampf(s / 0.11f, 0.22f, 1.0f)
  val clampedDHead = min(0.76f, dHead)
  val headWidth = if (isSwastha) widthSwasthaBase(clampedDHead) else widthSethuBase(clampedDHead)
  if (u > 0.78f) {
    val tailT = (u - 0.78f) / 0.22f
    val minTip = if (isSwastha) 2.2f else 2.0f
    val bodyRef = if (isSwastha) 11.4f else 9.8f
    val tailW = max(minTip, bodyRef * (1.0f - tailT.pow(1.35f)))
    val blend = smoothstep(0.06f, 0.24f, dHead)
    return (headWidth * (1f - blend) + min(headWidth, tailW) * blend) * emergeScale
  }
  return headWidth * emergeScale
}

private fun buildRibbonIntoPath(
  pts: Array<HelixSample>,
  count: Int,
  isSwastha: Boolean,
  s: Float,
  outLeftX: FloatArray,
  outLeftY: FloatArray,
  outRightX: FloatArray,
  outRightY: FloatArray,
  targetPath: Path,
) {
  targetPath.reset()
  if (count < 3) return

  for (i in 0 until count) {
    val pPrev = pts[if (i > 0) i - 1 else 0]
    val pNext = pts[if (i < count - 1) i + 1 else count - 1]
    val dx = pNext.x - pPrev.x
    val dy = pNext.y - pPrev.y
    val len = max(hypot(dx, dy), 1.0f)
    val nx = -dy / len
    val ny = dx / len
    val w = dynamicSnakeWidth(pts[i].dHead, pts[i].u, s, isSwastha) * 0.5f
    outLeftX[i] = pts[i].x + nx * w
    outLeftY[i] = pts[i].y + ny * w
    outRightX[i] = pts[i].x - nx * w
    outRightY[i] = pts[i].y - ny * w
  }

  targetPath.moveTo(outLeftX[0], outLeftY[0])
  for (i in 1 until count) {
    targetPath.lineTo(outLeftX[i], outLeftY[i])
  }
  val tail = pts[count - 1]
  targetPath.quadraticTo(tail.x, tail.y, outRightX[count - 1], outRightY[count - 1])
  for (i in count - 2 downTo 0) {
    targetPath.lineTo(outRightX[i], outRightY[i])
  }

  val hx = pts[0].x
  val hy = pts[0].y
  val tx = pts[1].x - hx
  val ty = pts[1].y - hy
  val hl = max(hypot(tx, ty), 1.0f)
  val headExtend = (if (isSwastha) 4.0f else 3.2f) * clampf(s / 0.14f, 0.35f, 1.0f)
  val tipX = hx - (tx / hl) * headExtend
  val tipY = hy - (ty / hl) * headExtend
  targetPath.quadraticTo(tipX, tipY, outLeftX[0], outLeftY[0])
  targetPath.close()
}

private fun buildDynamicCrossingCuts(
  swPts: Array<HelixSample>,
  sePts: Array<HelixSample>,
  count: Int,
  swCutOut: Path,
  seCutOut: Path,
): Pair<Boolean, Boolean> {
  swCutOut.reset()
  seCutOut.reset()
  var openSw = false
  var openSe = false
  var hasSw = false
  var hasSe = false

  for (i in 0 until count) {
    val sw = swPts[i]
    val se = sePts[i]
    val closeInX = abs(sw.x - se.x) < 36.0f
    if (closeInX && sw.z >= se.z) {
      if (openSw) swCutOut.lineTo(sw.x, sw.y) else swCutOut.moveTo(sw.x, sw.y)
      openSw = true
      hasSw = true
    } else {
      openSw = false
    }
    if (closeInX && se.z > sw.z) {
      if (openSe) seCutOut.lineTo(se.x, se.y) else seCutOut.moveTo(se.x, se.y)
      openSe = true
      hasSe = true
    } else {
      openSe = false
    }
  }
  return hasSw to hasSe
}

private fun buildDiamondScaleOverlayPaths(
  tileSize: Float,
  outerTop: Float,
  outerMid: Float,
  outerBot: Float,
  innerInset: Float,
): Triple<Path, Path, Path> {
  val darkDiamonds = Path()
  val innerDiamonds = Path()
  val ridgeLines = Path()
  var y = 60f
  while (y <= 258f) {
    var x = 44f
    while (x <= 198f) {
      darkDiamonds.moveTo(x + outerMid, y + outerTop)
      darkDiamonds.lineTo(x + outerBot, y + outerMid)
      darkDiamonds.lineTo(x + outerMid, y + outerBot)
      darkDiamonds.lineTo(x + outerTop, y + outerMid)
      darkDiamonds.close()

      innerDiamonds.moveTo(x + outerMid, y + innerInset)
      innerDiamonds.lineTo(x + tileSize - innerInset * 1.3f, y + outerMid)
      innerDiamonds.lineTo(x + outerMid, y + tileSize - innerInset * 1.3f)
      innerDiamonds.lineTo(x + innerInset * 1.3f, y + outerMid)
      innerDiamonds.close()

      ridgeLines.moveTo(x, y + outerMid)
      ridgeLines.lineTo(x + outerMid, y)
      ridgeLines.moveTo(x + outerMid, y + tileSize)
      ridgeLines.lineTo(x + tileSize, y + outerMid)
      x += tileSize
    }
    y += tileSize
  }
  return Triple(darkDiamonds, innerDiamonds, ridgeLines)
}

private fun buildBrushedStaffOverlayPaths(): Array<Path> {
  val darkVerts = Path()
  val lightVerts = Path()
  val midVerts = Path()
  val latheHoriz = Path()

  var x = 109.5f
  while (x <= 130.5f) {
    darkVerts.moveTo(x + 0.9f, 32f)
    darkVerts.lineTo(x + 0.9f, 258f)
    lightVerts.moveTo(x + 2.2f, 32f)
    lightVerts.lineTo(x + 2.2f, 258f)
    midVerts.moveTo(x + 3.6f, 32f)
    midVerts.lineTo(x + 3.6f, 258f)
    x += 4.5f
  }

  var y = 32f
  while (y <= 258f) {
    latheHoriz.moveTo(110f, y + 13.4f)
    latheHoriz.lineTo(130f, y + 13.4f)
    y += 14f
  }
  return arrayOf(darkVerts, lightVerts, midVerts, latheHoriz)
}

private class EmblemGeometry {
  val finalSwastha = parseSvgPath(FINAL_SWASTHA_RIBBON_D)
  val finalSethu = parseSvgPath(FINAL_SETHU_RIBBON_D)
  val staffCollar = parseSvgPath(STAFF_CROWN_COLLAR_D)
  val staffPillar = parseSvgPath(STAFF_PILLAR_D)
  val wingsLeft = WINGS_LEFT_D.map(::parseSvgPath)
  val wingsRight = WINGS_RIGHT_D.map(::parseSvgPath)
  val veinsLeft = WING_VEINS_LEFT_D.map(::parseSvgPath)
  val veinsRight = WING_VEINS_RIGHT_D.map(::parseSvgPath)

  val swasthaScaleLayers = buildDiamondScaleOverlayPaths(
    tileSize = 8.5f,
    outerTop = 0.6f,
    outerMid = 4.25f,
    outerBot = 7.9f,
    innerInset = 1.3f,
  )
  val sethuScaleLayers = buildDiamondScaleOverlayPaths(
    tileSize = 8.0f,
    outerTop = 0.55f,
    outerMid = 4.0f,
    outerBot = 7.45f,
    innerInset = 1.2f,
  )
  val staffBrushLayers = buildBrushedStaffOverlayPaths()

  val swPts = Array(144) { HelixSample() }
  val sePts = Array(144) { HelixSample() }
  val edgeLeftX = FloatArray(144)
  val edgeLeftY = FloatArray(144)
  val edgeRightX = FloatArray(144)
  val edgeRightY = FloatArray(144)

  val dynSwastha = Path()
  val dynSethu = Path()
  val swCut = Path()
  val seCut = Path()

  val layerPaint = Paint()
  val boundsRect = Rect(-40f, -260f, 280f, 290f)

  val swasthaBrush = Brush.linearGradient(
    0.00f to Color(0xFF074B4E),
    0.28f to Color(0xFF0D7377),
    0.52f to Color(0xFF1A9E9F),
    0.76f to Color(0xFF0C686B),
    1.00f to Color(0xFF064043),
    start = Offset(79f, 0f),
    end = Offset(161f, 0f),
  )

  val sethuBrush = Brush.linearGradient(
    0.00f to Color(0xFF0B5035),
    0.28f to Color(0xFF16865B),
    0.52f to Color(0xFF28B47C),
    0.76f to Color(0xFF12734E),
    1.00f to Color(0xFF09452D),
    start = Offset(160f, 0f),
    end = Offset(80f, 0f),
  )

  val collarBrush = Brush.linearGradient(
    0.00f to Color(0xFF071828),
    0.26f to Color(0xFF133454),
    0.44f to Color(0xFF4A77A2),
    0.62f to Color(0xFF143758),
    0.86f to Color(0xFF0F2942),
    1.00f to Color(0xFF061421),
    start = Offset(111.5f, 0f),
    end = Offset(128.5f, 0f),
  )

  val pillarBrush = Brush.linearGradient(
    0.00f to Color(0xFF071828),
    0.26f to Color(0xFF133454),
    0.44f to Color(0xFF4A77A2),
    0.62f to Color(0xFF143758),
    0.86f to Color(0xFF0F2942),
    1.00f to Color(0xFF061421),
    start = Offset(116.2f, 0f),
    end = Offset(123.8f, 0f),
  )

  val orbBrush = Brush.radialGradient(
    0.00f to Color(0xFF8BB6DD),
    0.28f to Color(0xFF25527A),
    0.68f to Color(0xFF0F2942),
    1.00f to Color(0xFF061524),
    center = Offset(118.08f, 21.44f),
    radius = 8.96f,
  )

  val floorShadowBrush = Brush.radialGradient(
    0.0f to Color(0xFF071C2E).copy(alpha = 0.48f),
    1.0f to Color(0xFF071C2E).copy(alpha = 0f),
    center = Offset(120f, 260f),
    radius = 22f,
  )

  val leftTopWingBrushes = wingsLeft.take(2).map { path ->
    val b = path.getBounds()
    Brush.linearGradient(
      0.0f to Color(0xFF179497),
      0.52f to Color(0xFF0D7377),
      1.0f to Color(0xFF074B4E),
      start = Offset(b.left, b.top),
      end = Offset(b.right, b.bottom),
    )
  }
  val leftLowWingBrush = wingsLeft[2].getBounds().let { b ->
    Brush.linearGradient(
      0.0f to Color(0xFF28B27A),
      0.55f to Color(0xFF16865B),
      1.0f to Color(0xFF0C5639),
      start = Offset(b.left, b.top),
      end = Offset(b.right, b.bottom),
    )
  }
  val rightTopWingBrushes = wingsRight.take(2).map { path ->
    val b = path.getBounds()
    Brush.linearGradient(
      0.0f to Color(0xFF179497),
      0.52f to Color(0xFF0D7377),
      1.0f to Color(0xFF074B4E),
      start = Offset(b.left, b.top),
      end = Offset(b.right, b.bottom),
    )
  }
  val rightLowWingBrush = wingsRight[2].getBounds().let { b ->
    Brush.linearGradient(
      0.0f to Color(0xFF28B27A),
      0.55f to Color(0xFF16865B),
      1.0f to Color(0xFF0C5639),
      start = Offset(b.left, b.top),
      end = Offset(b.right, b.bottom),
    )
  }
}

private fun DrawScope.drawMaskedLayer(
  bounds: Rect,
  layerPaint: Paint,
  alpha: Float,
  block: DrawScope.() -> Unit,
) {
  if (alpha <= 0.004f) return
  layerPaint.alpha = alpha
  drawIntoCanvas { canvas -> canvas.saveLayer(bounds, layerPaint) }
  try {
    block()
  } finally {
    drawIntoCanvas { canvas -> canvas.restore() }
  }
}

private fun DrawScope.drawDiamondTextureOnClippedPath(
  clipShape: Path,
  baseBrush: Brush,
  scaleLayers: Triple<Path, Path, Path>,
  darkFill: Color,
  lightFill: Color,
  ridgeStroke: Color,
  ridgeWidth: Float,
  patternDeg: Float,
) {
  clipPath(clipShape) {
    drawPath(clipShape, brush = baseBrush)
    withTransform({ rotate(patternDeg, pivot = Offset(120f, 160f)) }) {
      drawPath(scaleLayers.first, color = darkFill)
      drawPath(scaleLayers.second, color = lightFill)
      drawPath(scaleLayers.third, color = ridgeStroke, style = Stroke(width = ridgeWidth))
    }
  }
}

@Composable
fun SwasthyaSetuAnimatedEmblemCanvas(
  elapsedMs: Float,
  modifier: Modifier = Modifier,
) {
  val geom = remember { EmblemGeometry() }
  val state = remember(elapsedMs) { computeEmblemRevealState(elapsedMs) }
  val climbLinear = clampf((elapsedMs - 120f) / 2960f, 0f, 1f)
  val s = easeInOutSine(climbLinear)
  val lockedHelix = climbLinear >= 1f

  Canvas(modifier = modifier) {
    val scale = min(size.width / VIEWBOX_WIDTH, size.height / VIEWBOX_HEIGHT)
    val dx = (size.width - VIEWBOX_WIDTH * scale) * 0.5f
    val dy = (size.height - VIEWBOX_HEIGHT * scale) * 0.5f

    withTransform({
      translate(dx, dy)
      scale(scale, scale, pivot = Offset.Zero)
    }) {
      // Ambient floor ground shadow as staff lowers (uniformly squished radial circle -> clean feathering)
      if (state.floorShadowOpacity > 0.004f) {
        withTransform({
          scale(
            scaleX = state.floorShadowScale,
            scaleY = 3.2f / 22f,
            pivot = Offset(120f, 260f),
          )
        }) {
          drawCircle(
            brush = geom.floorShadowBrush,
            radius = 22f,
            center = Offset(120f, 260f),
            alpha = (state.floorShadowOpacity / 0.42f).coerceIn(0f, 1f),
          )
        }
      }

      // Dynamic spiral snake geometry if still climbing
      var hasSwCut = false
      var hasSeCut = false
      if (!lockedHelix && s > 0.005f) {
        val uHead = 1f - s
        val nSeg = max(18, (140f * s).roundToInt()).coerceAtMost(143)
        val tailRelease = smoothstep(0.16f, 0.56f, s)
        val rippleMag = sin(PI.toFloat() * clampf(s / 0.96f, 0f, 1f)) * 3.8f

        for (i in 0..nSeg) {
          val k = i.toFloat() / nSeg.toFloat()
          val u = uHead + k * s
          val dHead = u - uHead
          val theta = HELIX_THETA_START + HELIX_THETA_SPAN * u
          val amp = ampProfileFinal(u)
          val headLift = -2.2f * exp(-(u / 0.04f).pow(2))
          val y = HELIX_Y_TOP + (HELIX_Y_BOT - HELIX_Y_TOP) * u + headLift
          val zSw = cos(theta)
          val zSe = -zSw
          val nearOriginPinch = if (k > 0.62f) {
            1f - (1f - tailRelease) * smoothstep(0.62f, 1f, k)
          } else {
            1f
          }
          val waveOffset = rippleMag * sin(PI.toFloat() * k) * sin(k * PI.toFloat() * 2.5f - s * PI.toFloat() * 4.5f)
          val offset = (amp * sin(theta) + waveOffset) * nearOriginPinch

          geom.swPts[i].apply {
            this.x = HELIX_CX + offset
            this.y = y
            this.z = zSw
            this.u = u
            this.dHead = dHead
          }
          geom.sePts[i].apply {
            this.x = HELIX_CX - offset
            this.y = y
            this.z = zSe
            this.u = u
            this.dHead = dHead
          }
        }
        val count = nSeg + 1
        buildRibbonIntoPath(
          geom.swPts, count, isSwastha = true, s = s,
          geom.edgeLeftX, geom.edgeLeftY, geom.edgeRightX, geom.edgeRightY, geom.dynSwastha,
        )
        buildRibbonIntoPath(
          geom.sePts, count, isSwastha = false, s = s,
          geom.edgeLeftX, geom.edgeLeftY, geom.edgeRightX, geom.edgeRightY, geom.dynSethu,
        )
        val cuts = buildDynamicCrossingCuts(geom.swPts, geom.sePts, count, geom.swCut, geom.seCut)
        hasSwCut = cuts.first
        hasSeCut = cuts.second
      }

      val activeSwastha = if (lockedHelix) geom.finalSwastha else geom.dynSwastha
      val activeSethu = if (lockedHelix) geom.finalSethu else geom.dynSethu

      withTransform({
        scale(state.assemblyScale, state.assemblyScale, pivot = Offset(120f, 140f))
      }) {
        // Phase 1: Single glowing origin seed dot & ripple halo
        if (state.seedOpacity > 0.004f) {
          withTransform({ scale(state.haloScale, state.haloScale, pivot = Offset(120f, 236f)) }) {
            drawCircle(
              color = Color(0xFF1A9E9F).copy(alpha = state.seedOpacity * 0.45f),
              radius = 12f,
              center = Offset(120f, 236f),
              style = Stroke(width = 1.5f),
            )
          }
          withTransform({ scale(state.seedScale, state.seedScale, pivot = Offset(120f, 236f)) }) {
            drawCircle(
              color = Color(0xFF0D7377).copy(alpha = state.seedOpacity),
              radius = 5.5f,
              center = Offset(120f, 236f),
            )
          }
        }

        // Phase 4: Symmetrical feathered wings with centered mid-veins & subtle depth drop shadow
        state.wings.forEachIndexed { idx, w ->
          if (w.opacity > 0.004f) {
            val lPath = geom.wingsLeft[idx]
            val lVein = geom.veinsLeft[idx]
            val lBrush = if (idx < 2) geom.leftTopWingBrushes[idx] else geom.leftLowWingBrush
            withTransform({
              translate(w.tx, w.ty)
              rotate(w.deg, pivot = Offset(109f, 52f))
              scale(w.sx, w.sy, pivot = Offset(109f, 52f))
            }) {
              withTransform({ translate(0f, 1.3f) }) {
                drawPath(lPath, color = Color(0xFF051726).copy(alpha = 0.14f * w.opacity))
              }
              drawPath(lPath, brush = lBrush, alpha = w.opacity)
              drawPath(
                lVein,
                color = Color(0xFFBDF2E2).copy(alpha = 0.24f * w.opacity),
                style = Stroke(width = 0.95f, cap = StrokeCap.Round),
              )
            }

            val rPath = geom.wingsRight[idx]
            val rVein = geom.veinsRight[idx]
            val rBrush = if (idx < 2) geom.rightTopWingBrushes[idx] else geom.rightLowWingBrush
            withTransform({
              translate(-w.tx, w.ty)
              rotate(-w.deg, pivot = Offset(131f, 52f))
              scale(w.sx, w.sy, pivot = Offset(131f, 52f))
            }) {
              withTransform({ translate(0f, 1.3f) }) {
                drawPath(rPath, color = Color(0xFF051726).copy(alpha = 0.14f * w.opacity))
              }
              drawPath(rPath, brush = rBrush, alpha = w.opacity)
              drawPath(
                rVein,
                color = Color(0xFFBDF2E2).copy(alpha = 0.24f * w.opacity),
                style = Stroke(width = 0.95f, cap = StrokeCap.Round),
              )
            }
          }
        }

        // Phase 3: Brushed-metal medical stick descending through center helix
        if (state.staffOpacity > 0.004f) {
          // Staff pillar in isolated saveLayer so crossing serpents mask it cleanly in emblem coordinates
          drawMaskedLayer(geom.boundsRect, geom.layerPaint, state.staffOpacity) {
            withTransform({ translate(0f, state.staffY) }) {
              withTransform({ translate(0f, 1.3f) }) {
                drawPath(geom.staffPillar, color = Color(0xFF051726).copy(alpha = 0.14f))
              }
              clipPath(geom.staffPillar) {
                drawPath(geom.staffPillar, brush = geom.pillarBrush)
                drawPath(geom.staffBrushLayers[0], color = Color(0xFF040D16).copy(alpha = 0.22f), style = Stroke(0.45f))
                drawPath(geom.staffBrushLayers[1], color = Color(0xFF99C2E8).copy(alpha = 0.16f), style = Stroke(0.45f))
                drawPath(geom.staffBrushLayers[2], color = Color(0xFF061421).copy(alpha = 0.18f), style = Stroke(0.40f))
                drawPath(geom.staffBrushLayers[3], color = Color(0xFF6D9CC7).copy(alpha = 0.12f), style = Stroke(0.38f))
              }
            }
            if (lockedHelix) {
              CROSSINGS.forEach { c ->
                val frontPath = if (c.frontIsSwastha) geom.finalSwastha else geom.finalSethu
                clipRect(92f, c.y - 19f, 148f, c.y + 19f) {
                  drawPath(frontPath, color = Color.Black, blendMode = BlendMode.Clear)
                  drawPath(
                    frontPath,
                    color = Color.Black,
                    style = Stroke(width = 4.6f, join = StrokeJoin.Round),
                    blendMode = BlendMode.Clear,
                  )
                }
              }
            }
          }

          // Top crown collar + engraved metallic rings + jewel finial orb
          withTransform({ translate(0f, state.staffY) }) {
            withTransform({ translate(0f, 1.3f) }) {
              drawPath(geom.staffCollar, color = Color(0xFF051726).copy(alpha = 0.14f * state.staffOpacity))
            }
            drawMaskedLayer(geom.boundsRect, geom.layerPaint, state.staffOpacity) {
              clipPath(geom.staffCollar) {
                drawPath(geom.staffCollar, brush = geom.collarBrush)
                drawPath(geom.staffBrushLayers[0], color = Color(0xFF040D16).copy(alpha = 0.22f), style = Stroke(0.45f))
                drawPath(geom.staffBrushLayers[1], color = Color(0xFF99C2E8).copy(alpha = 0.16f), style = Stroke(0.45f))
                drawPath(geom.staffBrushLayers[2], color = Color(0xFF061421).copy(alpha = 0.18f), style = Stroke(0.40f))
              }
              drawLine(
                color = Color(0xFF7AAAD4).copy(alpha = 0.34f),
                start = Offset(113.2f, 41.5f),
                end = Offset(126.8f, 41.5f),
                strokeWidth = 0.8f,
                cap = StrokeCap.Round,
              )
              drawLine(
                color = Color(0xFF7AAAD4).copy(alpha = 0.28f),
                start = Offset(115.6f, 49.5f),
                end = Offset(124.4f, 49.5f),
                strokeWidth = 0.7f,
                cap = StrokeCap.Round,
              )
              drawCircle(
                color = Color(0xFF051726).copy(alpha = 0.14f),
                radius = 6.4f,
                center = Offset(120f, 25.3f),
              )
              drawCircle(brush = geom.orbBrush, radius = 6.4f, center = Offset(120f, 24f))
            }
          }
        }

        // Phase 2: Textured Sethu & Swastha DNA-helix serpents with over/under crossing cutouts
        if (state.snakeOpacity > 0.004f) {
          // Sethu ribbon
          drawMaskedLayer(geom.boundsRect, geom.layerPaint, state.snakeOpacity) {
            withTransform({ translate(0f, 1.3f) }) {
              drawPath(activeSethu, color = Color(0xFF051726).copy(alpha = 0.14f))
            }
            drawDiamondTextureOnClippedPath(
              clipShape = activeSethu,
              baseBrush = geom.sethuBrush,
              scaleLayers = geom.sethuScaleLayers,
              darkFill = Color(0xFF063722).copy(alpha = 0.22f),
              lightFill = Color(0xFF7BF0BC).copy(alpha = 0.15f),
              ridgeStroke = Color(0xFF052C1B).copy(alpha = 0.18f),
              ridgeWidth = 0.52f,
              patternDeg = -42f,
            )
            if (lockedHelix) {
              CROSSINGS.filter { it.frontIsSwastha }.forEach { c ->
                clipRect(92f, c.y - 19f, 148f, c.y + 19f) {
                  drawPath(geom.staffPillar, color = Color.Black, blendMode = BlendMode.Clear)
                  drawPath(
                    geom.staffPillar,
                    color = Color.Black,
                    style = Stroke(width = 4.0f, join = StrokeJoin.Round),
                    blendMode = BlendMode.Clear,
                  )
                  drawPath(geom.finalSwastha, color = Color.Black, blendMode = BlendMode.Clear)
                  drawPath(
                    geom.finalSwastha,
                    color = Color.Black,
                    style = Stroke(width = 4.6f, join = StrokeJoin.Round),
                    blendMode = BlendMode.Clear,
                  )
                }
              }
            } else if (hasSwCut) {
              drawPath(
                geom.swCut,
                color = Color.Black,
                style = Stroke(width = 15.8f, cap = StrokeCap.Round, join = StrokeJoin.Round),
                blendMode = BlendMode.Clear,
              )
            }
          }

          // Swastha ribbon
          drawMaskedLayer(geom.boundsRect, geom.layerPaint, state.snakeOpacity) {
            withTransform({ translate(0f, 1.3f) }) {
              drawPath(activeSwastha, color = Color(0xFF051726).copy(alpha = 0.14f))
            }
            drawDiamondTextureOnClippedPath(
              clipShape = activeSwastha,
              baseBrush = geom.swasthaBrush,
              scaleLayers = geom.swasthaScaleLayers,
              darkFill = Color(0xFF042E30).copy(alpha = 0.22f),
              lightFill = Color(0xFF6EEAE8).copy(alpha = 0.14f),
              ridgeStroke = Color(0xFF032628).copy(alpha = 0.18f),
              ridgeWidth = 0.55f,
              patternDeg = 42f,
            )
            if (lockedHelix) {
              CROSSINGS.filter { !it.frontIsSwastha }.forEach { c ->
                clipRect(92f, c.y - 19f, 148f, c.y + 19f) {
                  drawPath(geom.staffPillar, color = Color.Black, blendMode = BlendMode.Clear)
                  drawPath(
                    geom.staffPillar,
                    color = Color.Black,
                    style = Stroke(width = 4.0f, join = StrokeJoin.Round),
                    blendMode = BlendMode.Clear,
                  )
                  drawPath(geom.finalSethu, color = Color.Black, blendMode = BlendMode.Clear)
                  drawPath(
                    geom.finalSethu,
                    color = Color.Black,
                    style = Stroke(width = 4.6f, join = StrokeJoin.Round),
                    blendMode = BlendMode.Clear,
                  )
                }
              }
            } else if (hasSeCut) {
              drawPath(
                geom.seCut,
                color = Color.Black,
                style = Stroke(width = 14.4f, cap = StrokeCap.Round, join = StrokeJoin.Round),
                blendMode = BlendMode.Clear,
              )
            }
          }
        }
      }
    }
  }
}

@Composable
fun SwasthyaSetuAnimatedSplashStage(
  elapsedMs: Float,
  subtitle: String,
  modifier: Modifier = Modifier,
) {
  val state = remember(elapsedMs) { computeEmblemRevealState(elapsedMs) }
  val density = LocalDensity.current

  Column(
    modifier = modifier.fillMaxWidth(),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.Center,
  ) {
    Box(
      modifier = Modifier
        .size(214.dp)
        .aspectRatio(VIEWBOX_WIDTH / VIEWBOX_HEIGHT),
      contentAlignment = Alignment.Center,
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize(0.86f)
          .graphicsLayer {
            alpha = state.auraOpacity
            scaleX = state.auraScale
            scaleY = state.auraScale
          }
          .clip(CircleShape)
          .background(
            Brush.radialGradient(
              0.0f to Color(0x3D1A9E9F),
              0.45f to Color(0x1F28B47C),
              0.74f to Color.Transparent,
            ),
          ),
      )

      SwasthyaSetuAnimatedEmblemCanvas(
        elapsedMs = elapsedMs,
        modifier = Modifier.fillMaxSize(),
      )
    }

    Spacer(Modifier.height(14.dp))

    Box(
      modifier = Modifier
        .width(140.dp)
        .height(1.5.dp)
        .graphicsLayer {
          alpha = state.sDiv
          scaleX = state.sDiv
        }
        .background(
          Brush.horizontalGradient(
            listOf(Color.Transparent, Color(0x730D7377), Color.Transparent),
          ),
        ),
    )

    Spacer(Modifier.height(12.dp))

    Text(
      text = buildAnnotatedString {
        withStyle(SpanStyle(color = Color(0xFF0F2942))) {
          append("SWASTHYA")
        }
        withStyle(SpanStyle(color = Color(0xFF0D7377))) {
          append("SETU")
        }
      },
      fontSize = 24.sp,
      lineHeight = 28.sp,
      fontWeight = FontWeight.ExtraBold,
      letterSpacing = 2.4.sp,
      maxLines = 1,
      textAlign = TextAlign.Center,
      modifier = Modifier.graphicsLayer {
        alpha = state.sWord
        translationY = with(density) { (14f * (1f - state.sWord)).dp.toPx() }
        val s = 0.96f + 0.04f * state.sWord
        scaleX = s
        scaleY = s
      },
    )

    Spacer(Modifier.height(6.dp))

    Text(
      text = "BRIDGING COMMUNITIES THROUGH HEALTHCARE",
      color = Color(0xFF4B666B),
      fontSize = 10.sp,
      lineHeight = 14.sp,
      fontWeight = FontWeight.SemiBold,
      letterSpacing = 1.3.sp,
      textAlign = TextAlign.Center,
      modifier = Modifier
        .padding(horizontal = 8.dp)
        .graphicsLayer {
          alpha = state.sTag
          translationY = with(density) { (10f * (1f - state.sTag)).dp.toPx() }
        },
    )

    Spacer(Modifier.height(6.dp))

    Text(
      text = subtitle,
      style = MaterialTheme.typography.labelLarge,
      color = DarkGreen,
      textAlign = TextAlign.Center,
      modifier = Modifier.graphicsLayer {
        alpha = state.sTag
      },
    )
  }
}

@Composable
fun SwasthyaSetuStaticLogoMark(
  modifier: Modifier = Modifier,
) {
  Image(
    painter = painterResource(id = R.drawable.swasthyasetu_emblem_logo),
    contentDescription = "SwasthyaSetu Logo",
    modifier = modifier.fillMaxSize(),
    contentScale = ContentScale.Fit,
  )
}

internal fun isReducedMotionEnabled(context: Context): Boolean {
  return try {
    Settings.Global.getFloat(
      context.contentResolver,
      Settings.Global.ANIMATOR_DURATION_SCALE,
      1.0f,
    ) == 0f
  } catch (_: Exception) {
    false
  }
}
