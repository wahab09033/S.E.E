import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { computeLivePowerMix, formatNaira, getPowerSetupLabel } from '@see/core';

export function FlowScreen({ snapshot, palette, api, onRefresh }: any) {
  const s = snapshot.state.system;
  const t = snapshot.telemetry;
  const mix = computeLivePowerMix({
    loadKw: t.loadKw,
    solarKw: t.solarKw,
    powerSetup: s.powerSetup,
    isBlackout: t.isBlackout
  });
  const hourlyNgn = Math.round(mix.gridKw * s.tariffRate);

  async function toggleOutage() {
    await api.patchConfig({ isBlackout: !t.isBlackout });
    await onRefresh();
  }

  return (
    <View style={[styles.surface, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <Text style={[styles.eyebrow, { color: palette.mutedForeground }]}>LIVE POWER TOPOLOGY</Text>
      <Text style={[styles.h1, { color: palette.foreground }]}>{getPowerSetupLabel(s.powerSetup)}</Text>

      <View style={[styles.row, { borderTopColor: palette.border }]}>
        <Text style={{ color: palette.mutedForeground }}>Utility Grid ({s.discoCode})</Text>
        <Text style={[styles.val, { color: palette.foreground }]}>
          {t.isBlackout ? 'OUTAGE (0V)' : `${mix.gridKw.toFixed(2)} kW · ${t.voltageV}V`}
        </Text>
      </View>

      {s.powerSetup.hasSolar ? (
        <View style={[styles.row, { borderTopColor: palette.border }]}>
          <Text style={{ color: palette.mutedForeground }}>Solar PV Yield</Text>
          <Text style={[styles.val, { color: palette.accent }]}>{t.solarKw.toFixed(1)} kW ({mix.solarPct}%)</Text>
        </View>
      ) : null}

      <View style={[styles.row, { borderTopColor: palette.border }]}>
        <Text style={{ color: palette.mutedForeground }}>Live Grid Burn Rate</Text>
        <Text style={[styles.val, { color: palette.foreground }]}>{formatNaira(hourlyNgn)}/hr</Text>
      </View>

      <Pressable
        onPress={toggleOutage}
        style={[styles.btn, { backgroundColor: palette.primary }]}
      >
        <Text style={{ color: palette.primaryForeground, fontWeight: '800', fontSize: 13 }}>
          {t.isBlackout ? 'Restore Utility Supply' : 'Simulate Feeder Outage'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 10 },
  eyebrow: { fontSize: 12, fontWeight: '800' },
  h1: { fontSize: 20, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1 },
  val: { fontSize: 14, fontWeight: '800' },
  btn: { marginTop: 8, paddingVertical: 11, borderRadius: 12, alignItems: 'center' }
});
