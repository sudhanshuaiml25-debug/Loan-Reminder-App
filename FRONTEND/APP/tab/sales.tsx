import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { Pressable, RefreshControl, SectionList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { addDaysISO, api, inr, prettyDate, Sale, todayISO } from "@/src/api";
import { Button, CenterState, Ionicons } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";

export default function Sales() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["sales"], queryFn: () => api<Sale[]>("/sales") });
  const { refetch } = q;
  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));
  const del = useMutation({
    mutationFn: (id: string) => api(`/sales/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["sales"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); },
  });

  const { sections, today, week } = useMemo(() => {
    const list = q.data ?? [];
    const t = todayISO();
    const w = addDaysISO(-6);
    const groups: Record<string, Sale[]> = {};
    list.forEach((x) => (groups[x.date] ||= []).push(x));
    return {
      sections: Object.keys(groups).sort().reverse().map((date) => ({ date, total: groups[date].reduce((a, b) => a + b.amount, 0), data: groups[date] })),
      today: list.filter((x) => x.date === t).reduce((a, b) => a + b.amount, 0),
      week: list.filter((x) => x.date >= w).reduce((a, b) => a + b.amount, 0),
    };
  }, [q.data]);

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={s.title}>Daily Sales</Text>
        <View style={s.summary}>
          <View style={s.sumCell}><Text style={s.sumLabel}>Today</Text><Text style={s.sumVal} testID="sales-today-total">{inr(today)}</Text></View>
          <View style={s.sumCell}><Text style={s.sumLabel}>Last 7 days</Text><Text style={s.sumVal} testID="sales-week-total">{inr(week)}</Text></View>
        </View>
      </View>
      {q.isError ? (
        <CenterState testID="sales-error" icon="cloud-offline-outline" title="Failed to load sales" action={<Button testID="sales-retry-button" title="Retry" onPress={() => q.refetch()} />} />
      ) : (
        <SectionList
          testID="sales-list"
          sections={sections}
          keyExtractor={(x) => x.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.brandPrimary} />}
          renderSectionHeader={({ section }) => (
            <View style={s.secHead}>
              <Text style={s.secDate}>{section.date === todayISO() ? "Today" : prettyDate(section.date)}</Text>
              <Text style={s.secTotal}>{inr(section.total)}</Text>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <View testID={`sale-row-${item.id}`} style={[s.row, index === 0 && s.rowFirst, index === section.data.length - 1 && s.rowLast]}>
              <View style={s.rowIcon}><Ionicons name="cart" size={18} color={colors.brandPrimary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.amount}>{inr(item.amount)}</Text>
                {!!item.note && <Text style={s.note} numberOfLines={1}>{item.note}</Text>}
              </View>
              <Pressable testID={`delete-sale-${item.id}`} hitSlop={8} onPress={() => del.mutate(item.id)} style={s.trash}>
                <Ionicons name="trash-outline" size={20} color={colors.muted} />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={q.isLoading ? null : <CenterState testID="sales-empty" icon="receipt-outline" title="No sales logged yet" subtitle="Record what you sold each day to see your income." />}
        />
      )}
      <View style={[s.cta, { paddingBottom: bottomChrome + spacing.lg }]}>
        <Button testID="sales-add-sale-button" title="Add Sale" icon="add" onPress={() => router.push("/sale/new")} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { fontSize: 28, fontWeight: "800", color: c.onSurface, letterSpacing: -0.5 },
  summary: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  sumCell: { flex: 1, backgroundColor: c.brandTertiary, borderRadius: radius.md, padding: spacing.md },
  sumLabel: { fontSize: 12, color: c.onBrandTertiary, fontWeight: "600" },
  sumVal: { fontSize: 20, fontWeight: "800", color: c.onBrandTertiary, marginTop: 2 },
  secHead: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: spacing.xs },
  secDate: { fontSize: 14, fontWeight: "700", color: c.onSurfaceTertiary },
  secTotal: { fontSize: 14, fontWeight: "700", color: c.brandPrimary },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: c.surfaceSecondary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderWidth: 1, borderTopWidth: 0, borderColor: c.border },
  rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  rowLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  rowIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center" },
  amount: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  note: { fontSize: 13, color: c.muted, marginTop: 2 },
  trash: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  cta: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border },
}));
