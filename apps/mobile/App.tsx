import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  ScrollView
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SEE_THEMES } from '@see/tokens';
import { SeeApiClient } from '@see/core';
import { HomeScreen } from './src/screens/HomeScreen';
import { FlowScreen } from './src/screens/FlowScreen';
import { DevicesScreen } from './src/screens/DevicesScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';

type TabRoute = 'home' | 'flow' | 'devices' | 'profile';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:3400';

export default function App() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [route, setRoute] = useState<TabRoute>('home');
  const [snapshot, setSnapshot] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const api = useMemo(() => new SeeApiClient({ baseUrl: API_BASE }), []);
  const palette = SEE_THEMES[themeMode];

  async function refresh() {
    try {
      await api.establishSession();
      const res = await api.getState();
      setSnapshot(res);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Unable to reach S.E.E. API');
    }
  }

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, []);

  const tabs: { id: TabRoute; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'flow', label: 'Flow' },
    { id: 'devices', label: 'Devices' },
    { id: 'profile', label: 'Profile' }
  ];

  const renderScreen = () => {
    if (!snapshot) {
      return (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={{ color: palette.foreground, fontWeight: '700', fontSize: 15 }}>
            {error ? 'API Offline' : 'Connecting to S.E.E. Telemetry…'}
          </Text>
          {error ? <Text style={{ color: palette.mutedForeground, marginTop: 6 }}>{error}</Text> : null}
        </View>
      );
    }
    const commonProps = { snapshot, palette, api, onRefresh: refresh, isTablet };
    if (route === 'flow') return <FlowScreen {...commonProps} />;
    if (route === 'devices') return <DevicesScreen {...commonProps} />;
    if (route === 'profile') return <ProfileScreen {...commonProps} />;
    return <HomeScreen {...commonProps} />;
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Text style={[styles.brand, { color: palette.foreground }]}>S.E.E. Energy</Text>
        <Pressable
          onPress={() => setThemeMode(m => (m === 'dark' ? 'light' : 'dark'))}
          style={[styles.pillBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Text style={{ color: palette.foreground, fontWeight: '700', fontSize: 12 }}>
            {themeMode === 'dark' ? 'Light' : 'Dark'}
          </Text>
        </Pressable>
      </View>

      {/* Adaptive Tablet Sidebar + Phone Bottom Dock */}
      <View style={[styles.body, isTablet && styles.tabletBody]}>
        {isTablet ? (
          <View style={[styles.sidebar, { borderRightColor: palette.border, backgroundColor: palette.card }]}>
            {tabs.map(t => (
              <Pressable
                key={t.id}
                onPress={() => setRoute(t.id)}
                style={[
                  styles.navItem,
                  route === t.id && { backgroundColor: palette.primary }
                ]}
              >
                <Text style={{ color: route === t.id ? palette.primaryForeground : palette.foreground, fontWeight: '700' }}>
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.scrollContent}>{renderScreen()}</ScrollView>
      </View>

      {!isTablet ? (
        <View style={[styles.dock, { backgroundColor: palette.card, borderTopColor: palette.border }]}>
          {tabs.map(t => (
            <Pressable
              key={t.id}
              onPress={() => setRoute(t.id)}
              style={[styles.dockBtn, route === t.id && { backgroundColor: palette.primary }]}
            >
              <Text style={{ color: route === t.id ? palette.primaryForeground : palette.mutedForeground, fontWeight: '700', fontSize: 12 }}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1 },
  brand: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  pillBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  body: { flex: 1 },
  tabletBody: { flexDirection: 'row' },
  sidebar: { width: 196, borderRightWidth: 1, padding: 12, gap: 6 },
  navItem: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10 },
  scrollContent: { padding: 16, gap: 12 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1 },
  dock: { flexDirection: 'row', justifyContent: 'space-around', padding: 8, borderTopWidth: 1 },
  dockBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 }
});
