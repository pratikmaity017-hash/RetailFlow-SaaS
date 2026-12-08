import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import theme from "../../theme";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function AppButton({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
}) {
  const { colors } = useAppTheme();

  const isDisabled = disabled || loading;
  const isOutline = variant === "outline";

  const buttonBackground = isOutline ? "transparent" : colors.primary;

  const textColor = isOutline ? colors.primary : colors.onPrimary || "#FFFFFF";

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: buttonBackground,
          borderColor: colors.primary,
          borderWidth: isOutline ? 1 : 0,
          opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: theme.typography.sizes.base,
    fontWeight: theme.typography.weights.semibold,
  },
});
