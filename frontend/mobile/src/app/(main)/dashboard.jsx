import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import DashboardScreen from "../../features/dashboard/screens/DashboardScreen";
import EmailVerificationNotice from "../../components/auth/EmailVerificationNotice";

export default function DashboardPage() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.notice}>
          <EmailVerificationNotice />
        </View>

        <DashboardScreen />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  notice: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});
