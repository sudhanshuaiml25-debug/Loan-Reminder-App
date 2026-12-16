import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { Button, IconName, Ionicons } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { disableReminders, getPermState, notificationsSupported, PermState, REMINDERS_KEY, requestPerm, syncReminders } from "@/src/notify";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { storage } from "@/src/utils/storage";

export default function Profile() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const { user, logout } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [perm, setPerm] = useState<PermState>("undetermined");
  const [explain, setExplain] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const p = await getPermState();
        setPerm(p);
        setEnabled(p === "granted" && !!(await storage.getItem<boolean>(REMINDERS_KEY, false)));
      })();
    }, []),
  );

  const turnOn = async () => {
    const p = perm === "granted" ? "granted" : await requestPerm();
    setPerm(p);
    setExplain(false);
    if (p === "granted") {
      await storage.setItem(REMINDERS_KEY, true);
      setEnabled(true);
      syncReminders();
    }
  };

  const onToggle = async (v: boolean) => {
    if (!v) {
      await disableReminders();
      setEnabled(false);
    } else if (perm === "granted") {
      turnOn();
    } else {
      setExplain(true);
    }
  };

  const initials = (user?.name ?? "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const Row = ({ icon, label, value, testID }: { icon: IconName; label: string; value: string; testID: string }) => (
    <View style={s.row}>
      <Ionicons name={icon} size={20} color={colors.brandPrimary} />
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} testID={testID} numberOfLines={1}>{value || "—"}</Text>
    </View>
  );

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={s.title}>Profile</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: bottomChrome + spacing.xl }}>
        <View style={s.top}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          <Text style={s.name} testID="profile-name">{user?.name}</Text>
          {!!user?.shop_name && <Text style={s.shop}>{user.shop_name}</Text>}
        </View>

        <Text style={s.group}>Vendor details</Text>
        <View style={s.card}>
          <Row icon="storefront-outline" label="Shop" value={user?.shop_name ?? ""} testID="profile-shop" />
          <View style={s.div} />
          <Row icon="call-outline" label="Phone" value={user?.phone ?? ""} testID="profile-phone" />
          <View style={s.div} />
          <Row icon="mail-outline" label="Email" value={user?.email ?? ""} testID="profile-email" />
        </View>

        <Text style={s.group}>Reminders</Text>
        <View style={s.card}>
          <View style={s.row}>
            <Ionicons name="notifications-outline" size={20} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={s.rowLabel}>Due date alerts</Text>
              <Text style={s.hint}>{notificationsSupported ? "3 days, 1 day before & on due date, 9 AM" : "Available in the mobile app"}</Text>
            </View>
            <Switch
              testID="reminders-toggle"
              value={enabled}
              disabled={!notificationsSupported}
              onValueChange={onToggle}
              trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }}
            />
          </View>
          {explain && perm !== "blocked" && (
            <View style={s.explain} testID="reminders-explain">
              <Text style={s.explainText}>Allow notifications so we can remind you before each loan payment is due, with the amount to pay.</Text>
              <Button testID="reminders-allow-button" title="Allow notifications" onPress={turnOn} />
            </View>
          )}
          {perm === "blocked" && notificationsSupported && (
            <View style={s.explain} testID="reminders-blocked">
              <Text style={s.explainText}>Notifications are turned off for this app. Open Settings to allow loan reminders.</Text>
              <Button testID="open-settings-button" title="Open Settings" variant="secondary" onPress={() => Linking.openSettings()} />
            </View>
          )}
        </View>

        <Pressable testID="logout-button" onPress={logout} style={({ pressed }) => [s.logout, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={s.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { fontSize: 28, fontWeight: "800", color: c.onSurface, letterSpacing: -0.5 },
  top: { alignItems: "center", paddingVertical: spacing.lg },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: c.onBrandPrimary, fontSize: 28, fontWeight: "800" },
  name: { fontSize: 22, fontWeight: "800", color: c.onSurface, marginTop: spacing.md },
  shop: { fontSize: 15, color: c.muted, marginTop: 2 },
  group: { fontSize: 13, fontWeight: "700", color: c.muted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: spacing.xl, marginBottom: spacing.sm, marginLeft: spacing.xs },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: c.border },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 56, paddingVertical: spacing.sm },
  rowLabel: { fontSize: 16, color: c.onSurface, fontWeight: "500" },
  rowValue: { flex: 1, textAlign: "right", fontSize: 15, color: c.muted },
  hint: { fontSize: 12, color: c.muted, marginTop: 2 },
  div: { height: 1, backgroundColor: c.border, marginLeft: 52 },
  explain: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
  explainText: { fontSize: 14, color: c.onSurfaceTertiary, lineHeight: 20 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xl, minHeight: 52, borderRadius: radius.md, backgroundColor: c.errorSoft },
  logoutText: { color: c.error, fontSize: 16, fontWeight: "700" },
}));
