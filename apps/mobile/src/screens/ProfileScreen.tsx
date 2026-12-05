import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { computeGeneratorComparison, formatNaira, getPowerSetupLabel } from '@see/core';

export function ProfileScreen({ snapshot, palette }: any) {
  const s = snapshot.state.system;
  const t = snapshot.telemetry;
  const gen = computeGeneratorComparison(Math.max(1.2, t.loadKw), s.tariffRate);

  return (
    <View style={[styles.surface, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <Text style={[styles.eyebrow, { color: palette.mutedForeground }]}>HARDWARE & BAND A SLA</Text>
      <Text style={[styles.h1, { color: palette.foreground }]}>{s.holderName}</Text>
      <Text style={{ color: palette.mutedForeground, fontSize: 12 }}>
        {s.discoName} · Meter {s.meterNumber} · {getPowerSetupLabel(s.powerSetup)}
      </Text>

      <View style={[styles.row, { borderTopColor: palette.border }]}>
        <Text style={{ color: palette.mutedForeground }}>Band A Supply</Text>
        <Text style={[styles.val, { color: palette.accent }]}>{s.bandASupplyHours}h / 20h SLA</Text>
      </View>
      <View style={[styles.row, { borderTopColor: palette.border }]}>
        <Text style={{ color: palette.mutedForeground }}>Grid vs Diesel Gen</Text>
        <Text style={[styles.val, { color: palette.foreground }]}>
          {formatNaira(gen.gridHourlyNgn)}/hr vs {formatNaira(gen.genHourlyNgn)}/hr
        </Text>
      </View>
      <View style={[styles.row, { borderTopColor: palette.border }]}>
        <Text style={{ color: palette.mutedForeground }}>Adapters</Text>
        <Text style={[styles.val, { color: palette.foreground }]}>
          {snapshot.adapters.tuya} · {snapshot.adapters.solarman}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 10 },
  eyebrow: { fontSize: 12, fontWeight: '800' },
  h1: { fontSize: 20, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1 },
  val: { fontSize: 13, fontWeight: '800' }
});
