import React, { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../context/AuthContext";
import { useAppTheme } from "../../theme/ThemeProvider";

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function ProfileMenuHeader() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { user, logout } = useAuth();
  const { colors, isDark } = useAppTheme();

  const [visible, setVisible] = useState(false);

  const name = user?.name || "RetailFlow User";
  const email = user?.email || "No email available";
  const initials = getInitials(name);

  const styles = createStyles(colors, isDark);

  const openProfile = () => {
    setVisible(false);
    router.push("/profile");
  };

  const openSettings = () => {
    setVisible(false);
    router.push("/settings");
  };

  const confirmLogout = () => {
    setVisible(false);

    Alert.alert("Logout", "Are you sure you want to log out of RetailFlow?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await logout();
          } catch (error) {
            console.warn("Logout request failed:", error?.message);
          } finally {
            router.replace("/login");
          }
        },
      },
    ]);
  };

  return (
    <>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 8),
          },
        ]}
      >
        <Pressable
          onPress={() => setVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Open profile menu"
          style={({ pressed }) => [
            styles.avatarButton,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>

          <View style={styles.onlineDot} />
        </Pressable>

        <View style={styles.brand}>
          <Text style={styles.brandTitle}>RETAILFLOW</Text>
          <Text style={styles.brandSubtitle}>BUSINESS WORKSPACE</Text>
        </View>

        <View style={styles.headerBadge}>
          <View style={styles.headerBadgeDot} />
          <Text style={styles.headerBadgeText}>LIVE</Text>
        </View>
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            onPress={() => setVisible(false)}
          />

          <View
            style={[
              styles.menu,
              {
                top: Math.max(insets.top, 8) + 62,
              },
            ]}
          >
            <View style={styles.userSection}>
              <View style={styles.menuAvatar}>
                <Text style={styles.menuAvatarText}>{initials}</Text>
              </View>

              <View style={styles.userDetails}>
                <Text style={styles.userName} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.userEmail} numberOfLines={1}>
                  {email}
                </Text>
                <View style={styles.accountBadge}>
                  <View style={styles.accountDot} />
                  <Text style={styles.accountBadgeText}>
                    AUTHENTICATED ACCOUNT
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            <MenuItem
              icon="◉"
              title="My Profile"
              subtitle="View your account information"
              onPress={openProfile}
              styles={styles}
            />

            <MenuItem
              icon="⚙"
              title="Settings"
              subtitle="Appearance and preferences"
              onPress={openSettings}
              styles={styles}
            />

            <View style={styles.divider} />

            <Pressable
              onPress={confirmLogout}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.logoutItem,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.logoutIconBox}>
                <Text style={styles.logoutIcon}>↗</Text>
              </View>

              <View style={styles.menuItemContent}>
                <Text style={styles.logoutTitle}>Logout</Text>
                <Text style={styles.menuItemSubtitle}>
                  Sign out from this device
                </Text>
              </View>

              <Text style={styles.menuArrow}>›</Text>
            </Pressable>

            <Text style={styles.menuFooter}>
              RETAILFLOW · YOUR BUSINESS, IN FOCUS
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

function MenuItem({ icon, title, subtitle, onPress, styles }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
    >
      <View style={styles.menuIconBox}>
        <Text style={styles.menuIcon}>{icon}</Text>
      </View>

      <View style={styles.menuItemContent}>
        <Text style={styles.menuItemTitle}>{title}</Text>
        <Text style={styles.menuItemSubtitle}>{subtitle}</Text>
      </View>

      <Text style={styles.menuArrow}>›</Text>
    </Pressable>
  );
}

function createStyles(colors, isDark) {
  return StyleSheet.create({
    header: {
      minHeight: 66,
      paddingHorizontal: 18,
      paddingBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.glassStrong,
      borderBottomWidth: 1,
      borderBottomColor: colors.glassBorder,
      zIndex: 2,
    },
    avatarButton: {
      width: 43,
      height: 43,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    avatar: {
      width: 35,
      height: 35,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    avatarText: {
      color: colors.white,
      fontSize: 13,
      fontWeight: "900",
    },
    onlineDot: {
      position: "absolute",
      right: -1,
      bottom: -1,
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.success,
      borderWidth: 2,
      borderColor: colors.surface,
    },
    brand: {
      flex: 1,
      marginLeft: 12,
    },
    brandTitle: {
      fontSize: 12,
      fontWeight: "900",
      letterSpacing: 1.7,
      color: colors.text,
    },
    brandSubtitle: {
      fontSize: 8,
      fontWeight: "700",
      letterSpacing: 1.1,
      color: colors.textSecondary,
      marginTop: 4,
    },
    headerBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
    },
    headerBadgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
    headerBadgeText: {
      fontSize: 9,
      fontWeight: "900",
      color: colors.primary,
      letterSpacing: 0.7,
    },
    pressed: {
      opacity: 0.72,
      transform: [{ scale: 0.98 }],
    },
    modalRoot: {
      flex: 1,
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.overlay,
    },
    menu: {
      position: "absolute",
      left: 14,
      width: "88%",
      maxWidth: 360,
      padding: 15,
      borderRadius: 25,
      backgroundColor: colors.glassStrong,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: isDark ? 0.4 : 0.15,
      shadowRadius: 24,
      elevation: 18,
    },
    userSection: {
      flexDirection: "row",
      alignItems: "center",
      padding: 5,
      paddingBottom: 14,
    },
    menuAvatar: {
      width: 55,
      height: 55,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
      borderWidth: 3,
      borderColor: colors.primarySoft,
    },
    menuAvatarText: {
      color: colors.white,
      fontSize: 19,
      fontWeight: "900",
    },
    userDetails: {
      flex: 1,
      marginLeft: 12,
      minWidth: 0,
    },
    userName: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
    },
    userEmail: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 4,
    },
    accountBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 5,
      marginTop: 8,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
    },
    accountDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
    accountBadgeText: {
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.5,
      color: colors.primary,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 9,
    },
    menuItem: {
      minHeight: 67,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 5,
      borderRadius: 16,
    },
    menuIconBox: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    menuIcon: {
      fontSize: 21,
      color: colors.primary,
      fontWeight: "800",
    },
    menuItemContent: {
      flex: 1,
      marginLeft: 12,
    },
    menuItemTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    menuItemSubtitle: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 4,
    },
    menuArrow: {
      fontSize: 25,
      color: colors.textMuted,
      marginHorizontal: 7,
    },
    logoutItem: {
      minHeight: 65,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 5,
      borderRadius: 16,
    },
    logoutIconBox: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark ? "#422832" : "#FCECEF",
    },
    logoutIcon: {
      fontSize: 21,
      color: colors.danger,
      fontWeight: "900",
    },
    logoutTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.danger,
    },
    menuFooter: {
      textAlign: "center",
      fontSize: 8,
      fontWeight: "800",
      letterSpacing: 1,
      color: colors.textMuted,
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
  });
}
