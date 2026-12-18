package com.smartvilla.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartvilla.app.model.*
import com.smartvilla.app.ui.components.VillaCard
import com.smartvilla.app.ui.theme.*
import kotlin.math.max

private val AutumnIndigo = Color(0xFF818CF8)

@Composable
fun EnergyScreen(state: VillaState) {
    var period by remember { mutableStateOf("weekly") } // "weekly" | "yearly"
    var selectedDayIdx by remember { mutableIntStateOf(state.time.dayOfWeek.coerceIn(0, 6)) }
    var selectedMonthIdx by remember { mutableIntStateOf(state.time.season.defaultMonthIndex.coerceIn(0, 11)) }

    val tariff = getActiveTariff(state.time.hour)
    val stats = state.stats

    val netPositiveExport = stats.netWatts <= 0
    val netColor = if (netPositiveExport) AccentEmerald else AccentAmber

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 20.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                EnergyKpiCard(
                    modifier = Modifier.weight(1f),
                    title = "Anlık Tüketim",
                    value = "${stats.currentWatts} W",
                    sub = "${String.format("%.2f", stats.currentKw)} kW",
                    icon = Icons.Rounded.Bolt,
                    accent = AccentSky,
                )
                EnergyKpiCard(
                    modifier = Modifier.weight(1f),
                    title = "Güneş Paneli",
                    value = "-${stats.solarWatts} W",
                    sub = state.time.season.label,
                    icon = Icons.Rounded.SolarPower,
                    accent = AccentEmerald,
                )
            }
        }

        item {
            VillaCard(active = netPositiveExport) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Net Şebeke Dengesi", color = TextSecondary, fontSize = 12.sp)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${if (stats.netWatts > 0) "+" else ""}${stats.netWatts} W",
                            color = netColor,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = if (netPositiveExport) "Güneş üretimi tüketimi karşılıyor"
                            else "Şebekeden aktif çekim yapılıyor",
                            color = TextSecondary,
                            fontSize = 11.sp,
                        )
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = netColor.copy(alpha = 0.16f),
                        border = BorderStroke(1.dp, netColor.copy(alpha = 0.45f)),
                    ) {
                        Text(
                            text = if (netPositiveExport) "FAZLA ÜRETİM" else "${String.format("%.2f", stats.netKw)} kW",
                            color = netColor,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        }

        item {
            val tariffColor = when (tariff.code) {
                "T1" -> AccentAmber
                "T2" -> AccentRose
                else -> AccentEmerald
            }
            VillaCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = tariffColor.copy(alpha = 0.18f),
                            ) {
                                Text(
                                    text = tariff.code,
                                    color = tariffColor,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                )
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = tariff.name,
                                color = TextPrimary,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Saat: ${tariff.windowLabel} • Birim: ${String.format("%.2f", tariff.rateTlPerKwh)} ₺/kWh",
                            color = TextSecondary,
                            fontSize = 12.sp,
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))
                HorizontalDivider(color = BorderSubtle.copy(alpha = 0.5f))
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    CostStat("Saatlik Net", "${String.format("%.2f", stats.netHourlyCostTl)} ₺")
                    CostStat("Doğalgaz", "${String.format("%.2f", stats.gasHourlyCostTl)} ₺/sa")
                    CostStat("Tahmini Aylık", "${stats.monthlyCostTl} ₺")
                }
            }
        }

        // Interactive 7-Day & 12-Month Consumption Charts
        item {
            VillaCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (period == "weekly") "7 Günlük Tüketim" else "Yıllık Tüketim Özeti",
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(BgSurfaceElevated)
                            .padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        PeriodChip("7 Günlük", period == "weekly") { period = "weekly" }
                        PeriodChip("Yıllık", period == "yearly") { period = "yearly" }
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                if (period == "weekly") {
                    val selectedDay = WEEKLY_CONSUMPTION_PROFILE[selectedDayIdx.coerceIn(0, 6)]
                    val isLiveDay = selectedDay.dayIndex == state.time.dayOfWeek
                    val maxKwh = WEEKLY_CONSUMPTION_PROFILE.maxOf { it.kwh }

                    // Selected Day Header + < / > Stepper
                    SelectionDetailBar(
                        title = selectedDay.day,
                        badge = if (isLiveDay) "Canlı Gün" else null,
                        badgeColor = AccentSky,
                        subtitle = selectedDay.note,
                        kwhText = "${String.format("%.1f", selectedDay.kwh)} kWh",
                        costText = "${selectedDay.costTl} ₺",
                        onPrev = { selectedDayIdx = (selectedDayIdx + 6) % 7 },
                        onNext = { selectedDayIdx = (selectedDayIdx + 1) % 7 },
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    // Tappable 7-day bar selector
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(132.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF0A1222))
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        WEEKLY_CONSUMPTION_PROFILE.forEachIndexed { idx, entry ->
                            val isSelected = idx == selectedDayIdx
                            val isToday = entry.dayIndex == state.time.dayOfWeek
                            val barColor = when {
                                isSelected -> AccentSky
                                isToday -> AccentEmerald
                                idx == 2 || idx == 6 -> AccentAmber.copy(alpha = 0.7f)
                                else -> AutumnIndigo.copy(alpha = 0.65f)
                            }
                            TappableBarColumn(
                                label = entry.short,
                                valueText = "${entry.kwh.toInt()}",
                                ratio = (entry.kwh / maxKwh).toFloat(),
                                selected = isSelected,
                                barColor = barColor,
                                modifier = Modifier.weight(1f),
                                onClick = { selectedDayIdx = idx },
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // 24-Hour Smooth Curve Chart for the Selected Day
                    val hourlyPoints = remember(selectedDayIdx) {
                        computeDailyCurvePoints(selectedDay)
                    }
                    ConsumptionCurveChart(
                        title = "${selectedDay.day} • Saatlik Tüketim Eğrisi (kW)",
                        points = hourlyPoints,
                        xLabels = listOf("00", "06", "12", "18", "24"),
                        lineColor = AccentSky,
                        unitSuffix = " kW",
                    )

                    Spacer(modifier = Modifier.height(12.dp))
                    val totalKwh = WEEKLY_CONSUMPTION_PROFILE.sumOf { it.kwh }
                    val totalTl = WEEKLY_CONSUMPTION_PROFILE.sumOf { it.costTl }
                    SummaryFooter(
                        leftLabel = "Haftalık Toplam",
                        leftVal = "${String.format("%.1f", totalKwh)} kWh",
                        rightLabel = "Haftalık Tutar",
                        rightVal = "$totalTl ₺",
                    )
                } else {
                    val selectedMonth = MONTHLY_CONSUMPTION_PROFILE[selectedMonthIdx.coerceIn(0, 11)]
                    val activeIdx = state.time.season.defaultMonthIndex
                    val isActiveMonth = selectedMonthIdx == activeIdx
                    val maxKwh = MONTHLY_CONSUMPTION_PROFILE.maxOf { it.kwh }.toDouble()
                    val selectedColor = seasonAccent(selectedMonth.season)

                    // Selected Month Header + < / > Stepper
                    SelectionDetailBar(
                        title = selectedMonth.month,
                        badge = if (isActiveMonth) "Aktif Ay" else selectedMonth.season.label,
                        badgeColor = selectedColor,
                        subtitle = selectedMonth.note,
                        kwhText = "${selectedMonth.kwh} kWh",
                        costText = "${selectedMonth.costTl} ₺",
                        onPrev = { selectedMonthIdx = (selectedMonthIdx + 11) % 12 },
                        onNext = { selectedMonthIdx = (selectedMonthIdx + 1) % 12 },
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    // Tappable 12-month bar selector
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(132.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF0A1222))
                            .padding(horizontal = 4.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        MONTHLY_CONSUMPTION_PROFILE.forEachIndexed { idx, entry ->
                            val isSelected = idx == selectedMonthIdx
                            val baseColor = seasonAccent(entry.season)
                            TappableBarColumn(
                                label = entry.short,
                                valueText = "${entry.kwh}",
                                ratio = (entry.kwh / maxKwh).toFloat(),
                                selected = isSelected,
                                barColor = if (isSelected) baseColor else baseColor.copy(alpha = 0.45f),
                                compact = true,
                                modifier = Modifier.weight(1f),
                                onClick = { selectedMonthIdx = idx },
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // Monthly Weekly-Breakdown Curve Chart for the Selected Month
                    val monthCurvePoints = remember(selectedMonthIdx) {
                        computeMonthlyCurvePoints(selectedMonth)
                    }
                    ConsumptionCurveChart(
                        title = "${selectedMonth.month} • Haftalık Tüketim Grafiği (kWh)",
                        points = monthCurvePoints,
                        xLabels = listOf("1. Hf", "2. Hf", "3. Hf", "4. Hf"),
                        lineColor = selectedColor,
                        unitSuffix = " kWh",
                    )

                    Spacer(modifier = Modifier.height(12.dp))
                    val totalKwh = MONTHLY_CONSUMPTION_PROFILE.sumOf { it.kwh }
                    val totalTl = MONTHLY_CONSUMPTION_PROFILE.sumOf { it.costTl }
                    SummaryFooter(
                        leftLabel = "Yıllık Toplam",
                        leftVal = "$totalKwh kWh",
                        rightLabel = "Yıllık Tutar",
                        rightVal = "$totalTl ₺",
                    )
                }
            }
        }
    }
}

private fun seasonAccent(season: Season): Color = when (season) {
    Season.WINTER -> AccentSky
    Season.SPRING -> AccentEmerald
    Season.SUMMER -> AccentAmber
    Season.AUTUMN -> AutumnIndigo
}

private fun computeDailyCurvePoints(day: WeeklyConsumptionEntry): List<Float> {
    val scale = (day.kwh / 18.0).toFloat()
    val basePattern = when (day.dayIndex) {
        2, 6 -> listOf(0.28f, 0.24f, 0.45f, 0.72f, 1.38f, 1.65f, 1.25f, 1.48f, 1.15f, 0.55f) // Çar & Paz çamaşır/evde
        5 -> listOf(0.30f, 0.26f, 0.42f, 0.85f, 1.05f, 1.18f, 1.35f, 1.62f, 1.40f, 0.65f)    // Cmt misafir akşamı
        else -> listOf(0.25f, 0.22f, 0.58f, 0.78f, 0.68f, 0.62f, 0.95f, 1.45f, 1.22f, 0.45f) // Hafta içi akşam zirve
    }
    return basePattern.map { (it * scale * 10f).toInt() / 10f }
}

private fun computeMonthlyCurvePoints(month: MonthlyConsumptionEntry): List<Float> {
    val avgWeek = month.kwh / 4.0f
    val weights = when (month.season) {
        Season.WINTER -> listOf(0.96f, 1.08f, 1.04f, 0.92f)
        Season.SUMMER -> listOf(0.92f, 1.02f, 1.10f, 0.96f)
        Season.SPRING -> listOf(1.04f, 0.98f, 0.95f, 1.03f)
        Season.AUTUMN -> listOf(0.94f, 0.99f, 1.05f, 1.02f)
    }
    return weights.map { ((avgWeek * it) * 10f).toInt() / 10f }
}

@Composable
private fun SelectionDetailBar(
    title: String,
    badge: String?,
    badgeColor: Color,
    subtitle: String,
    kwhText: String,
    costText: String,
    onPrev: () -> Unit,
    onNext: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = BgSurfaceElevated,
        border = BorderStroke(1.dp, BorderSubtle.copy(alpha = 0.6f)),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 6.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onPrev, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Önceki", tint = TextPrimary)
            }
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = title,
                        color = TextPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    if (!badge.isNullOrBlank()) {
                        Spacer(modifier = Modifier.width(6.dp))
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = badgeColor.copy(alpha = 0.18f),
                        ) {
                            Text(
                                text = badge,
                                color = badgeColor,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                    }
                }
                Text(
                    text = subtitle,
                    color = TextSecondary,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Column(horizontalAlignment = Alignment.End, modifier = Modifier.padding(horizontal = 4.dp)) {
                Text(kwhText, color = AccentSky, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text(costText, color = AccentAmber, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }
            IconButton(onClick = onNext, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ChevronRight, contentDescription = "Sonraki", tint = TextPrimary)
            }
        }
    }
}

@Composable
private fun TappableBarColumn(
    label: String,
    valueText: String,
    ratio: Float,
    selected: Boolean,
    barColor: Color,
    compact: Boolean = false,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxHeight()
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Bottom,
    ) {
        if (selected) {
            Box(
                modifier = Modifier
                    .size(5.dp)
                    .clip(CircleShape)
                    .background(Color.White)
            )
            Spacer(modifier = Modifier.height(2.dp))
        }
        if (!compact || selected) {
            Text(
                text = valueText,
                color = if (selected) TextPrimary else TextSecondary,
                fontSize = if (compact) 8.sp else 9.sp,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            )
            Spacer(modifier = Modifier.height(3.dp))
        }
        Box(
            modifier = Modifier
                .width(if (compact) 11.dp else 16.dp)
                .height(max(12f, ratio * 76f).dp)
                .clip(RoundedCornerShape(topStart = 5.dp, topEnd = 5.dp))
                .background(barColor)
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = label,
            color = if (selected) TextPrimary else TextSecondary,
            fontSize = if (compact) 9.sp else 10.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
        )
    }
}

@Composable
private fun ConsumptionCurveChart(
    title: String,
    points: List<Float>,
    xLabels: List<String>,
    lineColor: Color,
    unitSuffix: String,
) {
    val peak = points.maxOrNull() ?: 1f
    val minVal = points.minOrNull() ?: 0f

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFF0A1222))
            .padding(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                color = TextPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "Zirve: ${String.format("%.1f", peak)}$unitSuffix",
                color = lineColor,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(110.dp)
        ) {
            if (points.size < 2) return@Canvas
            val w = size.width
            val h = size.height
            val padTop = 10f
            val padBottom = 10f
            val usableH = h - padTop - padBottom
            val maxAxis = max(peak * 1.15f, 0.5f)
            val minAxis = max(0f, minVal * 0.4f)
            val range = max(maxAxis - minAxis, 0.1f)

            // Horizontal dashed gridlines
            val dash = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
            for (i in 0..2) {
                val gy = padTop + usableH * (i / 2f)
                drawLine(
                    color = BorderSubtle.copy(alpha = 0.45f),
                    start = Offset(0f, gy),
                    end = Offset(w, gy),
                    strokeWidth = 1.5f,
                    pathEffect = dash,
                )
            }

            val coords = points.mapIndexed { idx, value ->
                val x = (idx.toFloat() / (points.size - 1)) * w
                val norm = ((value - minAxis) / range).coerceIn(0f, 1f)
                val y = padTop + usableH * (1f - norm)
                Offset(x, y)
            }

            // Smooth cubic Bezier path
            val linePath = Path().apply {
                moveTo(coords.first().x, coords.first().y)
                for (i in 0 until coords.size - 1) {
                    val p0 = coords[i]
                    val p1 = coords[i + 1]
                    val cx = (p0.x + p1.x) / 2f
                    cubicTo(cx, p0.y, cx, p1.y, p1.x, p1.y)
                }
            }

            val fillPath = Path().apply {
                addPath(linePath)
                lineTo(coords.last().x, h)
                lineTo(coords.first().x, h)
                close()
            }

            drawPath(
                path = fillPath,
                brush = Brush.verticalGradient(
                    colors = listOf(lineColor.copy(alpha = 0.36f), Color.Transparent),
                    startY = padTop,
                    endY = h,
                ),
            )

            drawPath(
                path = linePath,
                color = lineColor,
                style = Stroke(width = 5f, cap = StrokeCap.Round),
            )

            // Data point markers
            val peakIdx = points.indices.maxByOrNull { points[it] } ?: 0
            coords.forEachIndexed { idx, pt ->
                val isPeak = idx == peakIdx
                drawCircle(
                    color = Color(0xFF0A1222),
                    radius = if (isPeak) 9f else 5.5f,
                    center = pt,
                )
                drawCircle(
                    color = if (isPeak) Color.White else lineColor,
                    radius = if (isPeak) 6f else 3.5f,
                    center = pt,
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            xLabels.forEach { lbl ->
                Text(text = lbl, color = TextSecondary, fontSize = 10.sp)
            }
        }
    }
}

@Composable
private fun EnergyKpiCard(
    modifier: Modifier = Modifier,
    title: String,
    value: String,
    sub: String,
    icon: ImageVector,
    accent: Color,
) {
    VillaCard(modifier = modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(text = title, color = TextSecondary, fontSize = 12.sp)
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(text = value, color = accent, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(2.dp))
        Text(text = sub, color = TextSecondary, fontSize = 11.sp)
    }
}

@Composable
private fun CostStat(label: String, value: String) {
    Column {
        Text(text = label, color = TextSecondary, fontSize = 11.sp)
        Text(text = value, color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun PeriodChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(8.dp),
        color = if (selected) AccentSky else Color.Transparent,
    ) {
        Text(
            text = label,
            color = if (selected) Color(0xFF082F49) else TextSecondary,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
        )
    }
}

@Composable
private fun SummaryFooter(
    leftLabel: String,
    leftVal: String,
    rightLabel: String,
    rightVal: String,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(BgSurfaceElevated)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column {
            Text(leftLabel, color = TextSecondary, fontSize = 11.sp)
            Text(leftVal, color = AccentSky, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(rightLabel, color = TextSecondary, fontSize = 11.sp)
            Text(rightVal, color = AccentEmerald, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        }
    }
}
