import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";

import { addDaysISO, api, isValidISO, todayISO } from "@/src/api";
import { FormScreen } from "@/src/components/FormScreen";
import { Button, Chips, Field } from "@/src/components/ui";
import { makeStyles, spacing } from "@/src/theme";

type Day = "today" | "yesterday";

export default function NewSale() {
  const s = useStyles();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [day, setDay] = useState<Day | null>("today");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return setError("Enter the sales amount");
    if (!isValidISO(date)) return setError("Date must be in YYYY-MM-DD format");
    setBusy(true);
    setError("");
    try {
      await api("/sales", { method: "POST", body: { amount: amt, date, note } });
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen title="Add Sale" footer={<Button testID="save-sale-button" title="Save Sale" icon="checkmark" onPress={save} loading={busy} />}>
      <Field testID="sale-amount-input" label="Sales amount" prefix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" autoFocus />
      <Text style={s.label}>Date</Text>
      <Chips testIDPrefix="sale-day" value={day} onChange={(d) => { setDay(d); setDate(d === "today" ? todayISO() : addDaysISO(-1)); }}
        options={[{ label: "Today", value: "today" }, { label: "Yesterday", value: "yesterday" }]} />
      <Field testID="sale-date-input" label="Or enter date (YYYY-MM-DD)" value={date} onChangeText={(v) => { setDate(v); setDay(null); }} autoCapitalize="none" />
      <Field testID="sale-note-input" label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. vegetables, tea, morning sales" />
      {!!error && <Text testID="sale-form-error" style={s.error}>{error}</Text>}
    </FormScreen>
  );
}

const useStyles = makeStyles((c) => ({
  label: { fontSize: 14, fontWeight: "600", color: c.onSurfaceTertiary },
  error: { color: c.error, marginTop: spacing.sm, fontSize: 14 },
}));
