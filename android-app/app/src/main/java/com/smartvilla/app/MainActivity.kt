package com.smartvilla.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.smartvilla.app.ui.screens.*
import com.smartvilla.app.ui.theme.*
import com.smartvilla.app.viewmodel.SmartVillaViewModel

private enum class VillaTab(val label: String, val header: String, val icon: ImageVector) {
    HOME("Evim", "Smart Villa", Icons.Rounded.Home),
    CLIMATE("İklim", "İklim & HVAC", Icons.Rounded.Thermostat),
    ENERGY("Enerji", "Enerji Yönetimi", Icons.Rounded.Bolt),
    DOORS("Kapılar", "Kapılar & Bahçe", Icons.Rounded.DoorFront),
    CAMERAS("Kameralar", "Güvenlik CCTV", Icons.Rounded.Videocam),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val darkBar = SystemBarStyle.dark(android.graphics.Color.parseColor("#0F172A"))
        enableEdgeToEdge(statusBarStyle = darkBar, navigationBarStyle = darkBar)

        setContent {
            SmartVillaTheme {
                SmartVillaRootScreen()
            }
        }
    }
}

@Composable
private fun SmartVillaRootScreen(viewModel: SmartVillaViewModel = viewModel()) {
    val isAuthenticated by viewModel.isAuthenticated.collectAsStateWithLifecycle()

    if (!isAuthenticated) {
        LoginScreen(
            onLogin = { email, password, rememberMe ->
                viewModel.login(email, password, rememberMe)
            }
        )
        return
    }

    val villaState by viewModel.villaState.collectAsStateWithLifecycle()
    val connected by viewModel.connected.collectAsStateWithLifecycle()
    val cameraFeed by viewModel.cameraFeed.collectAsStateWithLifecycle()

    var selectedTab by remember { mutableStateOf(VillaTab.HOME) }

    Scaffold(
        containerColor = BgDeep,
        topBar = {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(id = R.drawable.ic_smart_villa_logo),
                        contentDescription = "Smart Villa Logo",
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp)),
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = selectedTab.header,
                            color = TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = "Akıllı Villa Kontrol",
                            color = TextSecondary,
                            fontSize = 11.sp,
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = if (connected) AccentEmerald.copy(alpha = 0.14f) else AccentAmber.copy(alpha = 0.14f),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(if (connected) AccentEmerald else AccentAmber)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (connected) "Canlı" else "Bağlanıyor",
                                color = if (connected) AccentEmerald else AccentAmber,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }

                    IconButton(
                        onClick = { viewModel.logout() },
                        modifier = Modifier.size(32.dp),
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.Logout,
                            contentDescription = "Çıkış Yap",
                            tint = TextSecondary,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar(
                containerColor = Color(0xFF111C33),
                tonalElevation = 0.dp,
            ) {
                VillaTab.entries.forEach { tab ->
                    val active = selectedTab == tab
                    NavigationBarItem(
                        selected = active,
                        onClick = { selectedTab = tab },
                        icon = {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = tab.label,
                            )
                        },
                        label = {
                            Text(
                                text = tab.label,
                                fontSize = 10.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = AccentSky,
                            selectedTextColor = AccentSky,
                            indicatorColor = AccentSky.copy(alpha = 0.16f),
                            unselectedIconColor = TextSecondary,
                            unselectedTextColor = TextSecondary,
                        ),
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (selectedTab) {
                VillaTab.HOME -> HomeRoomsScreen(state = villaState, viewModel = viewModel)
                VillaTab.CLIMATE -> ClimateScreen(state = villaState, viewModel = viewModel)
                VillaTab.ENERGY -> EnergyScreen(state = villaState)
                VillaTab.DOORS -> DoorsGardenScreen(state = villaState, viewModel = viewModel)
                VillaTab.CAMERAS -> CamerasScreen(
                    villaState = villaState,
                    cameraFeed = cameraFeed,
                    viewModel = viewModel,
                )
            }
        }
    }
}
