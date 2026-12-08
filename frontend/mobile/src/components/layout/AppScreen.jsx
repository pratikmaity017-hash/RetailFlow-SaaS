import { StyleSheet, View } from "react-native";
import theme from "../../theme";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function AppScreen({
  children,
  padding = theme.spacing.lg,
  style,
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        { padding, backgroundColor: colors.background },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
