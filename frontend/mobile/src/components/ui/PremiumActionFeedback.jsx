import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAppTheme } from "../../theme/ThemeProvider";

export function PremiumConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  loading = false,
  onCancel,
  onConfirm,
}) {
  const { colors, isDark } = useAppTheme();

  const accent = danger
    ? colors.danger || "#EF5350"
    : colors.primary || "#8065FF";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={loading ? undefined : onCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.glassSurface || colors.surface,
              borderColor: colors.glassBorder || colors.border,
            },
          ]}
        >
          <View
            style={[styles.iconContainer, { backgroundColor: accent + "20" }]}
          >
            <Text style={{ fontSize: 27 }}>{danger ? "!" : "✓"}</Text>
          </View>

          <Text
            style={[styles.title, { color: colors.textPrimary || colors.text }]}
          >
            {title}
          </Text>

          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {message}
          </Text>

          <View style={styles.buttons}>
            <Pressable
              disabled={loading}
              onPress={onCancel}
              style={[
                styles.button,
                styles.cancelButton,
                {
                  borderColor: colors.glassBorder || colors.border,
                  backgroundColor: isDark ? "#FFFFFF0A" : "#00000006",
                },
              ]}
            >
              <Text
                style={[
                  styles.cancelText,
                  { color: colors.textPrimary || colors.text },
                ]}
              >
                Cancel
              </Text>
            </Pressable>

            <Pressable
              disabled={loading}
              onPress={onConfirm}
              style={[
                styles.button,
                styles.confirmButton,
                { backgroundColor: accent },
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function PremiumToast({
  visible,
  title,
  message,
  type = "success",
  onHide,
}) {
  const { colors, isDark } = useAppTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      translateY.setValue(18);
      return;
    }

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 16,
        stiffness: 150,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 18,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) onHide?.();
      });
    }, 2600);

    return () => clearTimeout(timer);
  }, [visible, opacity, translateY, onHide]);

  if (!visible) return null;

  const isError = type === "error";
  const accent = isError
    ? colors.danger || "#EF5350"
    : colors.success || "#16A36A";

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        {
          opacity,
          transform: [{ translateY }],
          backgroundColor: colors.glassSurface || colors.surface,
          borderColor: colors.glassBorder || colors.border,
          shadowColor: isDark ? "#000000" : accent,
        },
      ]}
    >
      <View style={[styles.toastIcon, { backgroundColor: accent + "20" }]}>
        <Text style={{ color: accent, fontSize: 17, fontWeight: "900" }}>
          {isError ? "!" : "✓"}
        </Text>
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.toastTitle,
            { color: colors.textPrimary || colors.text },
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.toastMessage, { color: colors.textSecondary }]}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5, 8, 20, 0.68)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 390,
    borderRadius: 28,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 12 },
    elevation: 18,
  },
  iconContainer: {
    height: 66,
    width: 66,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 21,
    fontWeight: "900",
    textAlign: "center",
  },
  message: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 10,
  },
  buttons: {
    flexDirection: "row",
    gap: 11,
    width: "100%",
    marginTop: 25,
  },
  button: {
    flex: 1,
    height: 49,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {
    elevation: 4,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: "800",
  },
  confirmText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  toast: {
    position: "absolute",
    top: 55,
    left: 16,
    right: 16,
    zIndex: 999,
    elevation: 20,
    borderWidth: 1,
    borderRadius: 19,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
  },
  toastIcon: {
    height: 39,
    width: 39,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  toastTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  toastMessage: {
    fontSize: 11,
    marginTop: 3,
  },
});
