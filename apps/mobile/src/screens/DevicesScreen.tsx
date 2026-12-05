import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

export function DevicesScreen({ snapshot, palette, api, onRefresh }: any) {
  const [notice, setNotice] = useState('');

  async function toggle(dev: any) {
    try {
      await api.toggleDevice(dev.id, { state: !dev.state });
      setNotice('');
      await onRefresh();
    } catch (err: any) {
      setNotice(err?.message || 'Switch protected');
    }
  }

  return (
    <View style={{ gap: 10 }}>
      {notice ? (
        <View style={[styles.banner, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={{ color: palette.foreground, fontWeight: '700', fontSize: 12 }}>{notice}</Text>
        </View>
      ) : null}

      <View style={[styles.surface, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.eyebrow, { color: palette.mutedForeground }]}>TUYA SMART CIRCUITS</Text>
        {snapshot.state.devices.map((d: any) => (
          <View key={d.id} style={[styles.row, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.foreground, fontWeight: '700' }}>{d.name}</Text>
              <Text style={{ color: palette.mutedForeground, fontSize: 12 }}>
                {d.room} · {d.state ? `${d.watts}W` : 'OFF'} · {d.priority}
              </Text>
            </View>
            <Pressable
              onPress={() => toggle(d)}
              style={[
                styles.chip,
                {
                  backgroundColor: d.state ? palette.primary : palette.secondary,
                  borderColor: palette.border
                }
              ]}
            >
              <Text style={{ color: d.state ? palette.primaryForeground : palette.foreground, fontWeight: '800', fontSize: 12 }}>
                {d.state ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#C77F52' },
  surface: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  eyebrow: { fontSize: 12, fontWeight: '800', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, gap: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, borderWidth: 1 }
});
