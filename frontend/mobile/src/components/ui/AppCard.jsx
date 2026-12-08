import { StyleSheet, View } from "react-native";
import theme from "../../theme";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function AppCard({
  children,
  padding = theme.spacing.lg,
  style,
}) {
  const { colors, isDark } = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        {
          padding,
          backgroundColor: colors.glassSurface || colors.surface,
          borderColor: colors.glassBorder || colors.border,
          shadowColor: colors.shadow || colors.primary,
          shadowOpacity: isDark ? 0.18 : 0.07,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowRadius: 14,
    elevation: 3,
  },
});
