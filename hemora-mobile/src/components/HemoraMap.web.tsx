import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card } from "@/components/ui";
import { Colors, Radius, Spacing } from "@/constants/theme";
import {
  type HemoraMapProps,
  MAP_PIN_COLORS,
} from "./HemoraMap.types";

export { type HemoraMapProps, type MapItem, type MapItemKind, MAP_PIN_COLORS, ZAMBIA_REGION } from "./HemoraMap.types";

export function HemoraMap({ items, selectedId, onSelect }: HemoraMapProps) {
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Card style={styles.notice}>
        <Ionicons name="map-outline" size={20} color={Colors.info} />
        <Text style={styles.noticeText}>
          Interactive map pins are available on iOS and Android. Select a location below or open it in Google Maps.
        </Text>
      </Card>
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        const pinColor = MAP_PIN_COLORS[item.kind];
        return (
          <Pressable key={item.id} onPress={() => onSelect(item)}>
            <Card style={isSelected ? styles.selectedCard : styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.titleRow}>
                  <View style={[styles.pinDot, { backgroundColor: pinColor }]} />
                  <Text style={styles.title} numberOfLines={1}>
                    {item.title}
                  </Text>
                </View>
                <Badge
                  label={item.kind}
                  tone={item.entityType === "campaign" ? "primary" : "info"}
                />
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.subtitle}
              </Text>
              <View style={styles.footer}>
                <Text style={styles.coords}>
                  {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                  {item.isApproximate ? " (approx.)" : ""}
                </Text>
                <Button
                  title="Open in Maps"
                  variant="ghost"
                  onPress={() =>
                    Linking.openURL(
                      `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`
                    )
                  }
                  style={styles.mapsBtn}
                />
              </View>
            </Card>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm, paddingBottom: Spacing.xl },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.infoBg,
    borderColor: Colors.info,
  },
  noticeText: { flex: 1, fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  card: { gap: Spacing.xs },
  selectedCard: { gap: Spacing.xs, borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: Spacing.sm },
  titleRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, flex: 1 },
  pinDot: { width: 10, height: 10, borderRadius: Radius.full },
  title: { fontSize: 14, fontWeight: "700", color: Colors.text, flex: 1 },
  subtitle: { fontSize: 13, color: Colors.textSecondary },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  coords: { fontSize: 12, color: Colors.textMuted },
  mapsBtn: { height: 34, paddingHorizontal: Spacing.md },
});
