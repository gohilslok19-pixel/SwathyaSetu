package com.swasthsetu.asha.ui.components

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.swasthsetu.asha.data.local.PatientPhotoStorage
import com.swasthsetu.asha.ui.i18n.AppStrings
import com.swasthsetu.asha.ui.theme.BorderOutline
import com.swasthsetu.asha.ui.theme.CriticalRed
import com.swasthsetu.asha.ui.theme.DarkGreen
import com.swasthsetu.asha.ui.theme.MintGreen
import com.swasthsetu.asha.ui.theme.OnWarningContainer
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface
import java.io.File

/**
 * Reusable selfie / patient verification photo capture controller & card.
 * Keeps captured images strictly in local app-private storage (`filesDir/patient_photos/`).
 */
@Composable
fun PatientPhotoCaptureCard(
  photoPath: String?,
  strings: AppStrings,
  onPhotoChanged: (String?) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  var pendingCapturePath by rememberSaveable { mutableStateOf<String?>(null) }
  var captureError by remember { mutableStateOf<String?>(null) }

  val bitmap = remember(photoPath) { PatientPhotoStorage.decodeBitmap(photoPath) }

  val takePictureLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.TakePicture(),
  ) { success ->
    val rawPath = pendingCapturePath
    pendingCapturePath = null
    if (success && rawPath != null) {
      val finalized = PatientPhotoStorage.finalizeCapturedPhoto(context, File(rawPath))
      if (finalized != null) {
        if (photoPath != null && photoPath != finalized) {
          PatientPhotoStorage.deletePhotoFile(photoPath)
        }
        captureError = null
        onPhotoChanged(finalized)
      } else {
        captureError = "Could not process captured photo. Please retake."
      }
    } else if (rawPath != null) {
      PatientPhotoStorage.deletePhotoFile(rawPath)
    }
  }

  val galleryLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.GetContent(),
  ) { uri ->
    if (uri != null) {
      val saved = PatientPhotoStorage.importFromUri(context, uri)
      if (saved != null) {
        if (photoPath != null && photoPath != saved) {
          PatientPhotoStorage.deletePhotoFile(photoPath)
        }
        captureError = null
        onPhotoChanged(saved)
      } else {
        captureError = "Selected photo could not be read."
      }
    }
  }

  fun launchCameraCapture() {
    runCatching {
      val (file, uri) = PatientPhotoStorage.createTempCaptureTarget(context)
      pendingCapturePath = file.absolutePath
      captureError = null
      takePictureLauncher.launch(uri)
    }.onFailure {
      captureError = "Camera unavailable on this device. Use Choose Photo instead."
    }
  }

  val permissionLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.RequestPermission(),
  ) { granted ->
    if (granted) {
      launchCameraCapture()
    } else {
      captureError = "Camera permission denied. Allow camera access or tap Choose Photo."
    }
  }

  fun onTakePhotoClick() {
    val hasPermission =
      ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
        PackageManager.PERMISSION_GRANTED
    if (hasPermission) {
      launchCameraCapture()
    } else {
      permissionLauncher.launch(Manifest.permission.CAMERA)
    }
  }

  Surface(
    modifier = modifier.fillMaxWidth(),
    shape = RoundedCornerShape(16.dp),
    color = SurfaceBg,
    border = BorderStroke(1.dp, if (bitmap != null) PrimaryGreen else BorderOutline),
  ) {
    Column(
      modifier = Modifier.padding(14.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(
          text = strings.photoProofTitle,
          style = MaterialTheme.typography.titleMedium,
          color = TextPrimary,
          modifier = Modifier.weight(1f),
        )
        Surface(
          shape = RoundedCornerShape(999.dp),
          color = if (bitmap != null) MintGreen else WarningContainer,
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Icon(
              imageVector = if (bitmap != null) Icons.Filled.CheckCircle else Icons.Filled.PhotoCamera,
              contentDescription = null,
              tint = if (bitmap != null) DarkGreen else OnWarningContainer,
              modifier = Modifier.size(14.dp),
            )
            Text(
              text = if (bitmap != null) "Verified" else "Pending",
              style = MaterialTheme.typography.labelMedium,
              color = if (bitmap != null) DarkGreen else OnWarningContainer,
            )
          }
        }
      }

      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
      ) {
        Box(
          modifier = Modifier
            .size(84.dp)
            .clip(CircleShape)
            .background(if (bitmap != null) MintGreen else WhiteSurface)
            .border(2.dp, if (bitmap != null) PrimaryGreen else BorderOutline, CircleShape)
            .clickable { onTakePhotoClick() },
          contentAlignment = Alignment.Center,
        ) {
          if (bitmap != null) {
            Image(
              bitmap = bitmap.asImageBitmap(),
              contentDescription = strings.photoProofTitle,
              contentScale = ContentScale.Crop,
              modifier = Modifier.fillMaxSize(),
            )
          } else {
            Icon(
              imageVector = Icons.Filled.PhotoCamera,
              contentDescription = strings.takeSelfiePhoto,
              tint = DarkGreen,
              modifier = Modifier.size(34.dp),
            )
          }
        }

        Column(
          modifier = Modifier.weight(1f),
          verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          Text(
            text = if (bitmap != null) strings.photoVerifiedBadge else strings.photoPendingBadge,
            style = MaterialTheme.typography.labelLarge,
            color = if (bitmap != null) DarkGreen else TextPrimary,
          )
          Text(
            text = "Stored locally on device for ASHA identity & gender confirmation (never sent to AI).",
            style = MaterialTheme.typography.bodyMedium,
            color = TextMuted,
          )
        }

        if (bitmap != null) {
          IconButton(
            onClick = {
              PatientPhotoStorage.deletePhotoFile(photoPath)
              onPhotoChanged(null)
            },
          ) {
            Icon(
              imageVector = Icons.Filled.DeleteOutline,
              contentDescription = "Remove photo",
              tint = CriticalRed,
            )
          }
        }
      }

      if (captureError != null) {
        Text(
          text = captureError!!,
          color = CriticalRed,
          style = MaterialTheme.typography.bodyMedium,
        )
      }

      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Surface(
          modifier = Modifier.weight(1.3f).clickable { onTakePhotoClick() },
          shape = RoundedCornerShape(12.dp),
          color = PrimaryGreen,
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(
              imageVector = if (bitmap != null) Icons.Filled.Refresh else Icons.Filled.PhotoCamera,
              contentDescription = null,
              tint = WhiteSurface,
              modifier = Modifier.size(18.dp),
            )
            Spacer(Modifier.width(6.dp))
            Text(
              text = if (bitmap != null) strings.retakePhoto else strings.takeSelfiePhoto,
              color = WhiteSurface,
              style = MaterialTheme.typography.labelLarge,
            )
          }
        }

        Surface(
          modifier = Modifier
            .weight(1f)
            .clickable { galleryLauncher.launch("image/*") },
          shape = RoundedCornerShape(12.dp),
          color = WhiteSurface,
          border = BorderStroke(1.dp, BorderOutline),
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(
              imageVector = Icons.Filled.PhotoLibrary,
              contentDescription = null,
              tint = DarkGreen,
              modifier = Modifier.size(18.dp),
            )
            Spacer(Modifier.width(6.dp))
            Text(
              text = strings.chooseGalleryPhoto,
              color = DarkGreen,
              style = MaterialTheme.typography.labelLarge,
            )
          }
        }
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        Icon(
          imageVector = Icons.Filled.VerifiedUser,
          contentDescription = null,
          tint = DarkGreen,
          modifier = Modifier.size(14.dp),
        )
        Text(
          text = "Supports front selfie camera or rear camera inside Android Camera app.",
          style = MaterialTheme.typography.labelMedium,
          color = TextMuted,
        )
      }
    }
  }
}
