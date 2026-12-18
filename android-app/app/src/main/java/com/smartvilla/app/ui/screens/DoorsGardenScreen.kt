package com.smartvilla.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartvilla.app.model.VillaState
import com.smartvilla.app.ui.components.DeviceToggleRow
import com.smartvilla.app.ui.components.VillaCard
import com.smartvilla.app.ui.theme.*
import com.smartvilla.app.viewmodel.SmartVillaViewModel

@Composable
fun DoorsGardenScreen(
    state: VillaState,
    viewModel: SmartVillaViewModel,
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 20.dp),
    ) {
        item {
            VillaCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Kapı & Geçiş Güvenliği",
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    FilledTonalButton(
                        onClick = { viewModel.closeAllDoors() },
                        colors = ButtonDefaults.filledTonalButtonColors(
                            containerColor = AccentRose.copy(alpha = 0.2f),
                            contentColor = Color(0xFFFDA4AF),
                        ),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text("Tüm Kapıları Kapat", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                DeviceToggleRow(
                    title = "Ana Giriş Kapısı",
                    subtitle = if (state.doors.frontDoor) "Açık" else "Kapalı",
                    icon = Icons.Rounded.DoorFront,
                    checked = state.doors.frontDoor,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setFrontDoor(it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Sürgülü Garaj Kapısı",
                    subtitle = if (state.gates.slidingGate) "Açık (Araç Girişi)" else "Kapalı",
                    icon = Icons.Rounded.Garage,
                    checked = state.gates.slidingGate,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setGate("slidingGate", it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Yaya Kapısı",
                    subtitle = if (state.gates.pedestrianGate) "Açık" else "Kapalı",
                    icon = Icons.Rounded.SensorDoor,
                    checked = state.gates.pedestrianGate,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setGate("pedestrianGate", it) },
                )
            }
        }

        item {
            VillaCard {
                Text(
                    text = "Bahçe & Sulama",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("Toprak Nemi", color = TextSecondary, fontSize = 12.sp)
                    Text(
                        text = "%${state.garden.moisture.toInt()}",
                        color = AccentEmerald,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { (state.garden.moisture / 100.0).toFloat().coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(6.dp)),
                    color = AccentEmerald,
                    trackColor = BgSurfaceElevated,
                )

                Spacer(modifier = Modifier.height(12.dp))
                DeviceToggleRow(
                    title = "Bahçe Sulama",
                    subtitle = if (state.garden.sprinklers) "Aktif • 400 W" else "Beklemede",
                    icon = Icons.Rounded.WaterDrop,
                    checked = state.garden.sprinklers,
                    accentColor = AccentEmerald,
                    onCheckedChange = { viewModel.setGardenSprinklers(it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Bahçe Aydınlatması",
                    subtitle = "120 W Çevre LED",
                    icon = Icons.Rounded.Lightbulb,
                    checked = state.garden.lights,
                    accentColor = AccentAmber,
                    onCheckedChange = { viewModel.setGardenLights(it) },
                )
            }
        }

        item {
            VillaCard {
                Text(
                    text = "Yüzme Havuzu",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("Havuz Su Seviyesi", color = TextSecondary, fontSize = 12.sp)
                    Text(
                        text = "%${state.pool.waterLevel.toInt()}",
                        color = AccentSky,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { (state.pool.waterLevel / 100.0).toFloat().coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(6.dp)),
                    color = AccentSky,
                    trackColor = BgSurfaceElevated,
                )

                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    PoolActionButton("Doldur", state.pool.action == "fill", Modifier.weight(1f)) {
                        viewModel.setPoolAction("fill")
                    }
                    PoolActionButton("Dur", state.pool.action == "idle", Modifier.weight(1f)) {
                        viewModel.setPoolAction("idle")
                    }
                    PoolActionButton("Boşalt", state.pool.action == "drain", Modifier.weight(1f)) {
                        viewModel.setPoolAction("drain")
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))
                DeviceToggleRow(
                    title = "Havuz LED Aydınlatma",
                    subtitle = "50 W Su Altı RGB LED",
                    icon = Icons.Rounded.Pool,
                    checked = state.pool.light,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setPoolLight(it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Devir Daim Motoru",
                    subtitle = "750 W Filtrasyon Pompası",
                    icon = Icons.Rounded.Waves,
                    checked = state.pool.circulation,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setPoolCirculation(it) },
                )
            }
        }
    }
}

@Composable
private fun PoolActionButton(
    label: String,
    active: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = if (active) AccentSky else BgSurfaceElevated,
        border = BorderStroke(1.dp, if (active) AccentSky else BorderSubtle.copy(alpha = 0.5f)),
    ) {
        Box(
            modifier = Modifier.padding(vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = label,
                color = if (active) Color(0xFF082F49) else TextPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}
