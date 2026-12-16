import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, inr, Loan, loanState } from "@/src/api";
import { LoanCard } from "@/src/components/LoanCard";
import { Button, CenterState, Chips } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, spacing, useTheme } from "@/src/theme";

type Filter = "all" | "active" | "overdue" | "paid";

export default function Loans() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const [filter, setFilter] = useState<Filter>("all");
  const q = useQuery({ queryKey: ["loans"], queryFn: () => api<Loan[]>("/loans") });
  const { refetch } = q;
  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const data = useMemo(() => {
    const list = q.data ?? [];
    if (filter === "all") return list;
    if (filter === "paid") return list.filter((l) => l.status === "paid");
    if (filter === "overdue") return list.filter((l) => loanState(l) === "overdue");
    return list.filter((l) => l.status === "active");
  }, [q.data, filter]);
  const outstanding = (q.data ?? []).reduce((a, l) => a + (l.status === "active" ? l.balance : 0), 0);

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={s.title}>My Loans</Text>
        <Text style={s.sub} testID="loans-outstanding-total">Balance to pay: {inr(outstanding)}</Text>
        <Chips
          testIDPrefix="loan-filter"
          value={filter}
          onChange={setFilter}
          options={[{ label: "All", value: "all" }, { label: "Active", value: "active" }, { label: "Overdue", value: "overdue" }, { label: "Paid", value: "paid" }]}
        />
      </View>
      {q.isError ? (
        <CenterState testID="loans-error" icon="cloud-offline-outline" title="Failed to load loans" action={<Button testID="loans-retry-button" title="Retry" onPress={() => q.refetch()} />} />
      ) : (
        <FlatList
          testID="loans-list"
          data={data}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => <LoanCard loan={item} />}
          contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.brandPrimary} />}
          ListEmptyComponent={
            q.isLoading ? null : (
              <CenterState testID="loans-empty" icon="wallet-outline" title={filter === "all" ? "No loans recorded yet" : "No loans here"} subtitle="Add a loan you took to track its balance and due date." />
            )
          }
        />
      )}
      <View style={[s.cta, { paddingBottom: bottomChrome + spacing.lg }]}>
        <Button testID="loans-add-loan-button" title="Add Loan" icon="add" onPress={() => router.push("/loan/new")} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { fontSize: 28, fontWeight: "800", color: c.onSurface, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: c.muted, marginTop: 2 },
  cta: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border },
}));
