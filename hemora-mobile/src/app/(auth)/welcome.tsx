import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card } from "@/components/ui";
import { Colors, Radius, Spacing } from "@/constants/theme";

const HIGHLIGHTS: Array<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  bg: string;
  color: string;
}> = [
  {
    icon: "cube-outline",
    title: "Inventory Tracking",
    description: "Real-time blood stock levels across groups, components, and thresholds.",
    bg: Colors.primaryLight,
    color: Colors.primary,
  },
  {
    icon: "analytics-outline",
    title: "AI Forecasting",
    description: "XGBoost demand prediction to spot shortages before emergencies strike.",
    bg: Colors.infoBg,
    color: Colors.info,
  },
  {
    icon: "megaphone-outline",
    title: "Donor Mobilisation",
    description: "Targeted blood drive campaigns and instant alerts for eligible donors.",
    bg: Colors.successBg,
    color: Colors.success,
  },
];

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.iconOuter}>
            <View style={styles.iconCircle}>
              <Ionicons name="water" size={44} color={Colors.white} />
            </View>
          </View>
          <Text style={styles.brand}>HEMORA</Text>
          <Text style={styles.pillText}>Zambia Blood Supply Network</Text>
          <Text style={styles.tagline}>
            AI-powered blood inventory management, demand forecasting, and donor mobilisation.
          </Text>
        </View>

        <View style={styles.highlights}>
          {HIGHLIGHTS.map((item) => (
            <Card key={item.title} style={styles.highlightCard}>
              <View style={[styles.highlightIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={styles.highlightCopy}>
                <Text style={styles.highlightTitle}>{item.title}</Text>
                <Text style={styles.highlightDesc}>{item.description}</Text>
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <Button title="Sign In" onPress={() => router.push("/(auth)/sign-in")} />
        <Button
          title="Create Donor Account"
          variant="ghost"
          onPress={() => router.push("/(auth)/sign-up")}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    gap: Spacing.xxl,
    paddingVertical: Spacing.lg,
  },
  hero: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  iconOuter: {
    width: 108,
    height: 108,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    fontSize: 34,
    fontWeight: "800",
    color: Colors.primary,
    letterSpacing: 2.5,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primaryDark,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
    overflow: "hidden",
  },
  tagline: {
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
    textAlign: "center",
    maxWidth: 320,
    marginTop: Spacing.xs,
  },
  highlights: {
    gap: Spacing.sm,
  },
  highlightCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
  },
  highlightIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  highlightCopy: {
    flex: 1,
    gap: 2,
  },
  highlightTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  highlightDesc: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  actions: {
    gap: Spacing.md,
    paddingTop: Spacing.md,
  },
});
