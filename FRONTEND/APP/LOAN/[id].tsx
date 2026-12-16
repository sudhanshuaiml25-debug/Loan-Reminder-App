import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, dueText, inr, isValidISO, LoanDetail, loanState, prettyDate, todayISO } from "@/src/api";
import { ScreenHeader } from "@/src/components/FormScreen";
import { Button, CenterState, Field, Ionicons, Loading, Progress, StatusBadge } from "@/src/components/ui";
import { syncReminders } from "@/src/notify";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";

export default function LoanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["loan", id], queryFn: () => api<LoanDetail>(`/loans/${id}`) });
  const [sheet, setSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data)
    return (
      <View style={s.root}>
        <ScreenHeader title="Loan" />
        <CenterState testID="loan-error" icon="alert-circle-outline" title="Could not load loan" action={<Button testID="loan-retry-button" title="Retry" onPress={() => q.refetch()} />} />
      </View>
    );

  const { loan, repayments } = q.data;
  const state = loanState(loan);
  const tone = { paid: colors.success, overdue: colors.error, due_soon: colors.warning, active: colors.brandPrimary }[state];

  const refreshAll = (data: LoanDetail) => {
    qc.setQueryData(["loan", id], data);
    qc.invalidateQueries({ queryKey: ["loans"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    syncReminders();
  };

  const openSheet = () => { setAmount(""); setDate(todayISO()); setNote(""); setError(""); setSheet(true); };

  const pay = async () => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return setError("Enter the amount you paid");
    if (amt > loan.balance) return setError(`Amount cannot be more than balance ${inr(loan.balance)}`);
    if (!isValidISO(date)) return setError("Date must be in YYYY-MM-DD format");
    setBusy(true);
    setError("");
    try {
      refreshAll(await api<LoanDetail>(`/loans/${id}/repayments`, { method: "POST", body: { amount: amt, date, note } }));
      setSheet(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removeRepayment = async (repId: string) => {
    refreshAll(await api<LoanDetail>(`/repayments/${repId}`, { method: "DELETE" }));
  };

  const deleteLoan = async () => {
    await api(`/loans/${id}`, { method: "DELETE" });
    qc.invalidateQueries();
    syncReminders();
    router.back();
  };

  return (
    <View style={s.root}>
      <ScreenHeader title={loan.lender_name} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}>
        <View style={s.hero} testID="loan-summary-card">
          <View style={s.rowBetween}>
            <Text style={s.heroLabel}>Balance to pay</Text>
            <StatusBadge state={state} testID="loan-status-badge" />
          </View>
          <Text style={s.balance} testID="loan-balance">{inr(loan.balance)}</Text>
          <Progress value={loan.total_payable ? loan.amount_paid / loan.total_payable : 0} color={state === "paid" ? colors.success : undefined} />
          <Text style={s.progressText} testID="loan-paid-text">Paid {inr(loan.amount_paid)} of {inr(loan.total_payable)}</Text>
          <View style={[s.dueBox, { borderColor: tone }]}>
            <Ionicons name="calendar-outline" size={20} color={tone} />
            <View style={{ flex: 1 }}>
              <Text style={s.dueDate}>Due {prettyDate(loan.due_date)}</Text>
              <Text style={[s.dueText, { color: tone }]} testID="loan-due-text">{dueText(loan)}</Text>
            </View>
          </View>
        </View>

        <View style={s.card}>
          {[
            ["Loan amount", inr(loan.principal)],
            [`Interest (${loan.interest_rate}%)`, inr(loan.interest_amount)],
            ["Total to repay", inr(loan.total_payable)],
            ["Taken on", prettyDate(loan.start_date)],
          ].map(([k, v], i) => (
            <View key={k} style={[s.infoRow, i > 0 && s.infoBorder]}>
              <Text style={s.infoKey}>{k}</Text>
              <Text style={s.infoVal}>{v}</Text>
            </View>
          ))}
          {!!loan.notes && <View style={[s.infoRow, s.infoBorder]}><Text style={s.infoKey}>Notes</Text><Text style={[s.infoVal, { flex: 1, textAlign: "right" }]}>{loan.notes}</Text></View>}
        </View>

        <Text style={s.section}>Repayment history</Text>
        {repayments.length === 0 ? (
          <Text style={s.empty} testID="repayments-empty">No repayments recorded yet.</Text>
        ) : (
          <View style={s.card}>
            {repayments.map((r, i) => (
              <View key={r.id} testID={`repayment-row-${r.id}`} style={[s.repRow, i > 0 && s.infoBorder]}>
                <View style={s.repIcon}><Ionicons name="arrow-up" size={16} color={colors.success} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.repAmt}>{inr(r.amount)}</Text>
                  <Text style={s.repDate}>{prettyDate(r.date)}{r.note ? ` · ${r.note}` : ""}</Text>
                </View>
                <Pressable testID={`delete-repayment-${r.id}`} hitSlop={8} onPress={() => removeRepayment(r.id)} style={s.trash}>
                  <Ionicons name="trash-outline" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {confirmDelete ? (
          <View style={s.confirm} testID="delete-loan-confirm">
            <Text style={s.confirmText}>Delete this loan and all its repayments?</Text>
            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <Button testID="delete-loan-cancel-button" title="Cancel" variant="secondary" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
              <Button testID="delete-loan-confirm-button" title="Delete" variant="danger" onPress={deleteLoan} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button testID="delete-loan-button" title="Delete loan" variant="ghost" icon="trash-outline" onPress={() => setConfirmDelete(true)} style={{ marginTop: spacing.xl }} />
        )}
      </ScrollView>

      {loan.status !== "paid" && (
        <View style={[s.cta, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Button testID="record-repayment-button" title="Record Repayment" icon="cash-outline" onPress={openSheet} />
        </View>
      )}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <Pressable style={s.backdrop} onPress={() => setSheet(false)} testID="repayment-sheet-backdrop" />
          <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]} testID="repayment-sheet">
            <View style={s.handle} />
            <Text style={s.sheetTitle}>Record repayment</Text>
            <Text style={s.sheetSub}>Balance: {inr(loan.balance)}</Text>
            <Field testID="repayment-amount-input" label="Amount paid" prefix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
            <Pressable testID="repayment-pay-full-chip" onPress={() => setAmount(String(loan.balance))} style={s.fullChip}>
              <Text style={s.fullChipText}>Pay full balance {inr(loan.balance)}</Text>
            </Pressable>
            <Field testID="repayment-date-input" label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} autoCapitalize="none" />
            <Field testID="repayment-note-input" label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. cash, UPI" />
            {!!error && <Text testID="repayment-error" style={s.error}>{error}</Text>}
            <Button testID="repayment-save-button" title="Save Repayment" onPress={pay} loading={busy} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  hero: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.xl, borderWidth: 1, borderColor: c.border },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroLabel: { fontSize: 14, color: c.muted, fontWeight: "600" },
  balance: { fontSize: 40, fontWeight: "800", color: c.onSurface, letterSpacing: -1, marginVertical: spacing.md },
  progressText: { fontSize: 14, color: c.muted, marginTop: spacing.sm },
  dueBox: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, borderWidth: 1.5, backgroundColor: c.surface },
  dueDate: { fontSize: 15, fontWeight: "600", color: c.onSurface },
  dueText: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, marginTop: spacing.lg },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  infoBorder: { borderTopWidth: 1, borderTopColor: c.border },
  infoKey: { fontSize: 15, color: c.muted },
  infoVal: { fontSize: 15, fontWeight: "700", color: c.onSurface },
  section: { fontSize: 18, fontWeight: "800", color: c.onSurface, marginTop: spacing.xl },
  empty: { color: c.muted, marginTop: spacing.md, fontSize: 15 },
  repRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.xs, paddingVertical: spacing.sm },
  repIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.successSoft, alignItems: "center", justifyContent: "center" },
  repAmt: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  repDate: { fontSize: 13, color: c.muted, marginTop: 2 },
  trash: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  confirm: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: radius.md, backgroundColor: c.errorSoft, gap: spacing.md },
  confirmText: { color: c.error, fontWeight: "700", fontSize: 15 },
  cta: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.xl, paddingTop: spacing.md },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: c.borderStrong, alignSelf: "center", marginBottom: spacing.lg },
  sheetTitle: { fontSize: 22, fontWeight: "800", color: c.onSurface },
  sheetSub: { fontSize: 15, color: c.muted, marginTop: 4, marginBottom: spacing.lg },
  fullChip: { alignSelf: "flex-start", backgroundColor: c.brandTertiary, borderRadius: radius.pill, paddingHorizontal: spacing.lg, height: 36, justifyContent: "center", marginTop: -spacing.sm, marginBottom: spacing.lg },
  fullChipText: { color: c.onBrandTertiary, fontWeight: "700", fontSize: 14 },
  error: { color: c.error, marginBottom: spacing.md, fontSize: 14 },
}));
