package com.smartvilla.app.ui.screens

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartvilla.app.model.CameraFeedState
import com.smartvilla.app.model.SECURITY_CAMERAS
import com.smartvilla.app.model.VillaState
import com.smartvilla.app.ui.components.VillaCard
import com.smartvilla.app.ui.theme.*
import com.smartvilla.app.viewmodel.SmartVillaViewModel
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun CamerasScreen(
    villaState: VillaState,
    cameraFeed: CameraFeedState?,
    viewModel: SmartVillaViewModel,
) {
    var selectedCamId by remember { mutableStateOf("cam1") }
    var liveClock by remember { mutableStateOf(currentClockString()) }

    val activeCam = SECURITY_CAMERAS.firstOrNull { it.id == selectedCamId } ?: SECURITY_CAMERAS.first()
    val isNightVision = villaState.time.hour >= 20.0 || villaState.time.hour < 6.0

    // Live clock ticking every 1s only while Cameras tab is active
    LaunchedEffect(Unit) {
        while (true) {
            liveClock = currentClockString()
            delay(1000L)
        }
    }

    // Request selected camera stream from PC simulation while inside CCTV tab
    DisposableEffect(selectedCamId) {
        viewModel.requestCamera(selectedCamId)
        onDispose {
            viewModel.requestCamera("none")
        }
    }

    val pulseTransition = rememberInfiniteTransition(label = "rec_pulse")
    val recAlpha by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 0.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 750, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "rec_alpha",
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Top CCTV status HUD
        VillaCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .alpha(recAlpha)
                            .clip(CircleShape)
                            .background(Color(0xFFEF4444))
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "REC",
                        color = Color(0xFFF87171),
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "• ${activeCam.shortName}",
                        color = TextPrimary,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                    )
                    if (isNightVision) {
                        Spacer(modifier = Modifier.width(8.dp))
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = AccentEmerald.copy(alpha = 0.18f),
                            border = BorderStroke(1.dp, AccentEmerald.copy(alpha = 0.45f)),
                        ) {
                            Text(
                                text = "IR: ON",
                                color = AccentEmerald,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                    }
                }

                Text(
                    text = liveClock,
                    color = AccentSky,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                )
            }
        }

        // Live Firebase CCTV Viewport (16:9)
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9.5f),
            shape = RoundedCornerShape(18.dp),
            color = Color(0xFF020617),
            border = BorderStroke(1.dp, BorderSubtle),
        ) {
            FirebaseCctvViewport(
                selectedCamId = selectedCamId,
                cameraFeed = cameraFeed,
                isNightVision = isNightVision,
            )
        }

        // 4 Camera Switcher Buttons (CAM 1..CAM 4)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SECURITY_CAMERAS.forEach { cam ->
                val isSelected = cam.id == selectedCamId
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .clickable { selectedCamId = cam.id },
                    shape = RoundedCornerShape(14.dp),
                    color = if (isSelected) AccentSky else BgCard,
                    border = BorderStroke(
                        1.dp,
                        if (isSelected) AccentSky else BorderSubtle.copy(alpha = 0.65f),
                    ),
                ) {
                    Column(
                        modifier = Modifier.padding(vertical = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Videocam,
                            contentDescription = cam.shortName,
                            tint = if (isSelected) Color(0xFF082F49) else TextSecondary,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(modifier = Modifier.height(3.dp))
                        Text(
                            text = cam.shortName,
                            color = if (isSelected) Color(0xFF082F49) else TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                        )
                    }
                }
            }
        }

        // Active camera info card
        VillaCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = activeCam.title,
                    color = TextPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                )
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = AccentEmerald.copy(alpha = 0.16f),
                ) {
                    Text(
                        text = "CANLI AKIŞ",
                        color = AccentEmerald,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                    )
                }
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = activeCam.description,
                color = TextSecondary,
                fontSize = 12.sp,
            )
        }
    }
}

@Composable
private fun FirebaseCctvViewport(
    selectedCamId: String,
    cameraFeed: CameraFeedState?,
    isNightVision: Boolean,
) {
    val bitmap: ImageBitmap? = remember(cameraFeed?.imageBase64, cameraFeed?.camId, selectedCamId) {
        if (cameraFeed != null && cameraFeed.camId == selectedCamId && cameraFeed.imageBase64.isNotBlank()) {
            decodeBase64Image(cameraFeed.imageBase64)
        } else {
            null
        }
    }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap,
                contentDescription = "CCTV Canlı Görüntü",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
            if (isNightVision) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0x28103022))
                )
            }
        } else {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                CircularProgressIndicator(
                    color = AccentSky,
                    strokeWidth = 2.5.dp,
                    modifier = Modifier.size(30.dp),
                )
                Text(
                    text = "${selectedCamId.uppercase()} canlı akışı bekleniyor...",
                    color = TextSecondary,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                )
                Text(
                    text = "PC'de 3D Akıllı Villa açık olduğunda canlı kare akar",
                    color = TextSecondary.copy(alpha = 0.7f),
                    fontSize = 11.sp,
                )
            }
        }

        // Subtle CCTV viewfinder corner brackets
        Canvas(modifier = Modifier.fillMaxSize().padding(12.dp)) {
            val len = 18.dp.toPx()
            val stroke = 2.dp.toPx()
            val c = Color.White.copy(alpha = 0.45f)
            val w = size.width
            val h = size.height

            // Top-left
            drawLine(c, Offset(0f, 0f), Offset(len, 0f), stroke)
            drawLine(c, Offset(0f, 0f), Offset(0f, len), stroke)
            // Top-right
            drawLine(c, Offset(w, 0f), Offset(w - len, 0f), stroke)
            drawLine(c, Offset(w, 0f), Offset(w, len), stroke)
            // Bottom-left
            drawLine(c, Offset(0f, h), Offset(len, h), stroke)
            drawLine(c, Offset(0f, h), Offset(0f, h - len), stroke)
            // Bottom-right
            drawLine(c, Offset(w, h), Offset(w - len, h), stroke)
            drawLine(c, Offset(w, h), Offset(w, h - len), stroke)
        }
    }
}

private fun decodeBase64Image(raw: String): ImageBitmap? {
    return try {
        val commaIdx = raw.indexOf(',')
        val clean = if (commaIdx >= 0) raw.substring(commaIdx + 1) else raw
        val bytes = Base64.decode(clean, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    } catch (_: Exception) {
        null
    }
}

private fun currentClockString(): String =
    SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())
