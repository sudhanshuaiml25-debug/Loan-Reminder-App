import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Dashboard, dueText, inr, loanState, todayISO } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Button, CenterState, Ionicons, Loading, StatusBadge } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";

const HERO = "https://images.unsplash.com/photo-1471897488648-5eae4ac6686b?crop=entropy&cs=srgb&fm=jpg&q=70&w=900";

export default function Home() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>(`/dashboard?today=${todayISO()}`) });
  const { refetch } = q;
  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data)
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <CenterState testID="dashboard-error" icon="cloud-offline-outline" title="Failed to load dashboard" subtitle={(q.error as Error)?.message}
          action={<Button testID="dashboard-retry-button" title="Retry" onPress={() => q.refetch()} />} />
      </View>
    );
  const d = q.data;
  const paidPct = d.total_payable ? Math.round((d.total_paid / d.total_payable) * 100) : 0;

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.hello} numberOfLines={1}>Namaste, {user?.name.split(" ")[0]}</Text>
          {!!user?.shop_name && <Text style={s.shop} numberOfLines={1}>{user.shop_name}</Text>}
        </View>
        <Pressable testID="header-add-loan-button" onPress={() => router.push("/loan/new")} style={s.iconBtn}>
          <Ionicons name="add" size={24} color={colors.onBrandPrimary} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: bottomChrome + spacing.xl }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.brandPrimary} />}
      >
        <View style={s.hero} testID="dashboard-hero-card">
          <Image source={HERO} style={s.heroImg} contentFit="cover" transition={300} />
          <LinearGradient colors={["transparent", colors.scrim, colors.brand]} locations={[0, 0.45, 1]} style={s.heroScrim} />
          <View style={s.heroBody}>
            <Text style={s.heroLabel}>Total loan balance</Text>
            <Text style={s.heroAmount} testID="dashboard-total-outstanding">{inr(d.total_outstanding)}</Text>
            <View style={s.heroTrack}><View style={[s.heroFill, { width: `${paidPct}%` }]} /></View>
            <View style={s.heroStats}>
              <View><Text style={s.heroStatLabel}>Borrowed</Text><Text style={s.heroStat} testID="dashboard-total-borrowed">{inr(d.total_borrowed)}</Text></View>
              <View><Text style={s.heroStatLabel}>Repaid</Text><Text style={s.heroStat} testID="dashboard-total-paid">{inr(d.total_paid)}</Text></View>
              <View><Text style={s.heroStatLabel}>Active</Text><Text style={s.heroStat} testID="dashboard-active-loans">{d.active_loans}</Text></View>
            </View>
          </View>
        </View>

        <View style={s.quickRow}>
          <Button testID="quick-add-loan-button" title="Add Loan" icon="add-circle-outline" onPress={() => router.push("/loan/new")} style={{ flex: 1 }} />
          <Button testID="quick-add-sale-button" title="Add Sale" icon="cart-outline" variant="secondary" onPress={() => router.push("/sale/new")} style={{ flex: 1 }} />
        </View>

        <Text style={s.section}>Payment reminders</Text>
        {d.reminders.length === 0 ? (
          <View style={s.okBox} testID="no-reminders">
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            <Text style={s.okText}>No payments due in the next 7 days</Text>
          </View>
        ) : (
          d.reminders.map((l) => {
            const st = loanState(l);
            const tone = st === "overdue" ? colors.error : colors.warning;
            return (
              <Pressable key={l.id} testID={`reminder-${l.id}`} onPress={() => router.push(`/loan/${l.id}`)} style={[s.reminder, { borderLeftColor: tone }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.remLender} numberOfLines={1}>{l.lender_name}</Text>
                  <Text style={[s.remDue, { color: tone }]}>{dueText(l)}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text style={s.remAmount}>{inr(l.balance)}</Text>
                  <StatusBadge state={st} />
                </View>
              </Pressable>
            );
          })
        )}

        <Text style={s.section}>Sales</Text>
        <Pressable testID="dashboard-sales-card" onPress={() => router.push("/(tabs)/sales")} style={s.salesCard}>
          <View style={s.salesCell}><Text style={s.salesLabel}>Today</Text><Text style={s.salesVal} testID="dashboard-today-sales">{inr(d.today_sales)}</Text></View>
          <View style={s.vDivider} />
          <View style={s.salesCell}><Text style={s.salesLabel}>Last 7 days</Text><Text style={s.salesVal}>{inr(d.week_sales)}</Text></View>
          <View style={s.vDivider} />
          <View style={s.salesCell}><Text style={s.salesLabel}>This month</Text><Text style={s.salesVal}>{inr(d.month_sales)}</Text></View>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.md, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  hello: { fontSize: 24, fontWeight: "800", color: c.onSurface, letterSpacing: -0.5 },
  shop: { fontSize: 14, color: c.muted, marginTop: 2 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  hero: { borderRadius: radius.lg, overflow: "hidden", minHeight: 230, backgroundColor: c.brand },
  heroImg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  heroScrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  heroBody: { padding: spacing.xl, paddingTop: 72 },
  heroLabel: { color: c.onBrand, opacity: 0.85, fontSize: 14, fontWeight: "600" },
  heroAmount: { color: c.onBrand, fontSize: 38, fontWeight: "800", letterSpacing: -1, marginVertical: spacing.sm },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" },
  heroFill: { height: 6, backgroundColor: c.brandSecondary },
  heroStats: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  heroStatLabel: { color: c.onBrand, opacity: 0.75, fontSize: 12 },
  heroStat: { color: c.onBrand, fontSize: 16, fontWeight: "700", marginTop: 2 },
  quickRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  section: { fontSize: 18, fontWeight: "800", color: c.onSurface, marginTop: spacing.xl, marginBottom: spacing.md },
  okBox: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: c.successSoft, padding: spacing.lg, borderRadius: radius.md },
  okText: { color: c.success, fontWeight: "600", fontSize: 15, flex: 1 },
  reminder: { flexDirection: "row", alignItems: "center", backgroundColor: c.surfaceSecondary, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: c.border, borderLeftWidth: 4 },
  remLender: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  remDue: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  remAmount: { fontSize: 18, fontWeight: "800", color: c.onSurface },
  salesCard: { flexDirection: "row", backgroundColor: c.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingVertical: spacing.lg },
  salesCell: { flex: 1, alignItems: "center", paddingHorizontal: spacing.xs },
  salesLabel: { fontSize: 12, color: c.muted },
  salesVal: { fontSize: 16, fontWeight: "800", color: c.onSurface, marginTop: 4 },
  vDivider: { width: 1, backgroundColor: c.border },
}));
