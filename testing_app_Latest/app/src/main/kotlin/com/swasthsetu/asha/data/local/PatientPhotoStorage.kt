package com.swasthsetu.asha.data.local

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

/**
 * Handles offline on-device storage of compressed patient identity/gender verification photos.
 * Stored strictly inside app-private filesDir (`patient_photos/`) and never sent to cloud AI.
 */
object PatientPhotoStorage {
  private const val PHOTO_DIR = "patient_photos"
  private const val MAX_DIMENSION_PX = 720

  private fun photoDir(context: Context): File =
    File(context.filesDir, PHOTO_DIR).apply { if (!exists()) mkdirs() }

  fun createTempCaptureTarget(context: Context): Pair<File, Uri> {
    val file = File(photoDir(context), "capture_${UUID.randomUUID()}.jpg")
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    return file to uri
  }

  fun finalizeCapturedPhoto(context: Context, rawCaptureFile: File): String? {
    if (!rawCaptureFile.exists() || rawCaptureFile.length() <= 0L) {
      rawCaptureFile.delete()
      return null
    }
    return runCatching {
      val saved = compressAndRotate(context, rawCaptureFile)
      rawCaptureFile.delete()
      saved
    }.getOrElse {
      rawCaptureFile.delete()
      null
    }
  }

  fun importFromUri(context: Context, sourceUri: Uri): String? {
    val tempFile = File(photoDir(context), "import_${UUID.randomUUID()}.jpg")
    return runCatching {
      context.contentResolver.openInputStream(sourceUri)?.use { input ->
        FileOutputStream(tempFile).use { output -> input.copyTo(output) }
      } ?: return null
      val saved = compressAndRotate(context, tempFile)
      tempFile.delete()
      saved
    }.getOrElse {
      tempFile.delete()
      null
    }
  }

  fun deletePhotoFile(path: String?) {
    if (path.isNullOrBlank()) return
    runCatching {
      val f = File(path)
      if (f.exists()) f.delete()
    }
  }

  fun decodeBitmap(path: String?, targetSizePx: Int = 360): Bitmap? {
    if (path.isNullOrBlank()) return null
    val file = File(path)
    if (!file.exists()) return null
    return runCatching {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(file.absolutePath, bounds)
      val sample = computeInSampleSize(bounds.outWidth, bounds.outHeight, targetSizePx)
      BitmapFactory.decodeFile(
        file.absolutePath,
        BitmapFactory.Options().apply { inSampleSize = sample },
      )
    }.getOrNull()
  }

  private fun compressAndRotate(context: Context, sourceFile: File): String? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(sourceFile.absolutePath, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    val sampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, MAX_DIMENSION_PX)
    val decoded =
      BitmapFactory.decodeFile(
        sourceFile.absolutePath,
        BitmapFactory.Options().apply { inSampleSize = sampleSize },
      ) ?: return null

    val rotated = applyExifRotation(decoded, sourceFile.absolutePath)
    val outFile = File(photoDir(context), "patient_${UUID.randomUUID()}.jpg")
    FileOutputStream(outFile).use { out ->
      rotated.compress(Bitmap.CompressFormat.JPEG, 82, out)
    }
    if (rotated !== decoded) decoded.recycle()
    rotated.recycle()
    return outFile.absolutePath
  }

  private fun applyExifRotation(bitmap: Bitmap, path: String): Bitmap {
    val orientation =
      runCatching {
        ExifInterface(path).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL,
        )
      }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)

    val degrees =
      when (orientation) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
        else -> 0f
      }
    if (degrees == 0f) return bitmap

    val matrix = Matrix().apply { postRotate(degrees) }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  private fun computeInSampleSize(width: Int, height: Int, maxTarget: Int): Int {
    var inSampleSize = 1
    while (width / inSampleSize > maxTarget * 2 || height / inSampleSize > maxTarget * 2) {
      inSampleSize *= 2
    }
    return inSampleSize
  }
}
