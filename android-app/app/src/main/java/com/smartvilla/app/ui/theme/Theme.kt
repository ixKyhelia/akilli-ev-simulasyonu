package com.smartvilla.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val BgDeep = Color(0xFF0F172A)
val BgCard = Color(0xFF1E293B)
val BgCardActive = Color(0xFF172B47)
val BgSurfaceElevated = Color(0xFF162032)
val BorderSubtle = Color(0xFF334155)
val AccentSky = Color(0xFF38BDF8)
val AccentEmerald = Color(0xFF10B981)
val AccentAmber = Color(0xFFF59E0B)
val AccentRose = Color(0xFFF43F5E)
val AccentOrange = Color(0xFFFB923C)
val TextPrimary = Color(0xFFF8FAFC)
val TextSecondary = Color(0xFF94A3B8)

private val SmartVillaColorScheme = darkColorScheme(
    primary = AccentSky,
    onPrimary = Color(0xFF082F49),
    secondary = AccentEmerald,
    onSecondary = Color(0xFF022C22),
    tertiary = AccentAmber,
    background = BgDeep,
    onBackground = TextPrimary,
    surface = BgCard,
    onSurface = TextPrimary,
    surfaceVariant = BgSurfaceElevated,
    onSurfaceVariant = TextSecondary,
    outline = BorderSubtle,
    error = AccentRose,
)

@Composable
fun SmartVillaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SmartVillaColorScheme,
        content = content,
    )
}
