import React, { useMemo, useState } from "react";
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingView,
  Screen,
} from "@/components/ui";
import {
  HemoraMap,
  MAP_PIN_COLORS,
  type MapItem,
  type MapItemKind,
} from "@/components/HemoraMap";
import { hemoraFetch } from "@/lib/api";
import type { Campaign, Facility } from "@/types/api";
import { Colors, Radius, Spacing } from "@/constants/theme";

const FILTER_CHIPS = [
  "All",
  "Campaigns",
  "Hospital",
  "Clinic",
  "Blood Bank",
  "Health Center",
  "Mobile Unit",
] as const;
type FilterChip = (typeof FILTER_CHIPS)[number];

const ZAMBIA_CITY_COORDS: Record<string, { latitude: number; longitude: number }> = {
  lusaka: { latitude: -15.3875, longitude: 28.3228 },
  ndola: { latitude: -12.9587, longitude: 28.6366 },
  kitwe: { latitude: -12.8024, longitude: 28.2132 },
  kabwe: { latitude: -14.4469, longitude: 28.4464 },
  livingstone: { latitude: -17.8419, longitude: 25.8543 },
  chipata: { latitude: -13.6339, longitude: 32.6508 },
  solwezi: { latitude: -12.1688, longitude: 26.3894 },
  kasama: { latitude: -10.2129, longitude: 31.1808 },
  mansa: { latitude: -11.1998, longitude: 28.8943 },
  choma: { latitude: -16.8065, longitude: 26.9531 },
  mufulira: { latitude: -12.5498, longitude: 28.2407 },
  chingola: { latitude: -12.5289, longitude: 27.8838 },
  mazabuka: { latitude: -15.856, longitude: 27.748 },
};

function resolveFallbackCoords(text: string): { latitude: number; longitude: number } | null {
  const lower = text.toLowerCase();
  for (const [city, coords] of Object.entries(ZAMBIA_CITY_COORDS)) {
    if (lower.includes(city)) return coords;
  }
  return null;
}

function normalizeFacilityKind(type: string): MapItemKind {
  if (
    type === "Hospital" ||
    type === "Clinic" ||
    type === "Blood Bank" ||
    type === "Health Center" ||
    type === "Mobile Unit"
  ) {
    return type;
  }
  return "Hospital";
}

export default function MapScreen() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [activeFilter, setActiveFilter] = useState<FilterChip>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const facilitiesQuery = useQuery({
    queryKey: ["facilities"],
    queryFn: () => hemoraFetch<Facility[]>("/api/hemora/facilities"),
  });

  const campaignsQuery = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => hemoraFetch<Campaign[]>("/api/hemora/campaigns"),
  });

  const allItems = useMemo<MapItem[]>(() => {
    const items: MapItem[] = [];

    for (const c of campaignsQuery.data ?? []) {
      const fallback = resolveFallbackCoords(
        `${c.locationName ?? ""} ${c.location ?? ""} ${c.title}`
      );
      const hasCoords = typeof c.latitude === "number" && typeof c.longitude === "number";
      const coords = hasCoords
        ? { latitude: c.latitude!, longitude: c.longitude! }
        : fallback ?? { latitude: -15.3875, longitude: 28.3228 };

      items.push({
        id: `campaign-${c.id}`,
        entityId: c.id,
        entityType: "campaign",
        kind: "Campaign",
        title: c.title,
        subtitle: c.locationName || c.location || "Location TBA",
        latitude: coords.latitude,
        longitude: coords.longitude,
        isApproximate: !hasCoords,
        phone: c.contactPhone ?? null,
        status: c.status,
      });
    }

    for (const f of facilitiesQuery.data ?? []) {
      const rawLat = (f as { latitude?: number | null }).latitude;
      const rawLng = (f as { longitude?: number | null }).longitude;
      const hasCoords = typeof rawLat === "number" && typeof rawLng === "number";
      const fallback = resolveFallbackCoords(`${f.address ?? ""} ${f.name}`);
      const coords = hasCoords
        ? { latitude: rawLat, longitude: rawLng }
        : fallback ?? { latitude: -15.3875, longitude: 28.3228 };

      items.push({
        id: `facility-${f.id}`,
        entityId: f.id,
        entityType: "facility",
        kind: normalizeFacilityKind(f.type),
        title: f.name,
        subtitle: f.address || f.type,
        latitude: coords.latitude,
        longitude: coords.longitude,
        isApproximate: !hasCoords,
        phone: f.phone ?? null,
      });
    }

    return items;
  }, [campaignsQuery.data, facilitiesQuery.data]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (activeFilter === "Campaigns" && item.entityType !== "campaign") return false;
      if (
        activeFilter !== "All" &&
        activeFilter !== "Campaigns" &&
        item.kind !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [allItems, activeFilter, search]);

  const selectedItem = useMemo(
    () => filteredItems.find((i) => i.id === selectedId) ?? null,
    [filteredItems, selectedId]
  );

  const isLoading = facilitiesQuery.isLoading || campaignsQuery.isLoading;
  const error = facilitiesQuery.error || campaignsQuery.error;
  const isRefetching = facilitiesQuery.isRefetching || campaignsQuery.isRefetching;

  const refetchAll = () => {
    facilitiesQuery.refetch();
    campaignsQuery.refetch();
  };

  if (isLoading && allItems.length === 0) {
    return <LoadingView label="Loading Zambia blood network..." />;
  }

  return (
    <Screen scroll={false}>
      <View style={styles.controls}>
        <View style={styles.topRow}>
          <View style={styles.searchWrap}>
            <Input
              label=""
              value={search}
              onChangeText={setSearch}
              placeholder="Search facilities or blood drives..."
              autoCapitalize="none"
            />
          </View>
          <View style={styles.toggle}>
            <Pressable
              onPress={() => setViewMode("map")}
              style={[styles.toggleBtn, viewMode === "map" && styles.toggleBtnActive]}
            >
              <Ionicons
                name="map"
                size={16}
                color={viewMode === "map" ? Colors.white : Colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() => setViewMode("list")}
              style={[styles.toggleBtn, viewMode === "list" && styles.toggleBtnActive]}
            >
              <Ionicons
                name="list"
                size={16}
                color={viewMode === "list" ? Colors.white : Colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {FILTER_CHIPS.map((chip) => {
            const active = activeFilter === chip;
            return (
              <Pressable
                key={chip}
                onPress={() => {
                  setActiveFilter(chip);
                  setSelectedId(null);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? <ErrorBanner message={error.message} onRetry={refetchAll} /> : null}
      </View>

      {filteredItems.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="location-outline"
            title="No locations found"
            subtitle="Try changing your search or filter selection."
          />
        </View>
      ) : viewMode === "map" ? (
        <View style={styles.mapContainer}>
          <HemoraMap
            items={filteredItems}
            selectedId={selectedId}
            onSelect={(item) => setSelectedId(item.id)}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetchAll}
              tintColor={Colors.primary}
            />
          }
        >
          {filteredItems.map((item) => {
            const active = item.id === selectedId;
            return (
              <Pressable key={item.id} onPress={() => setSelectedId(item.id)}>
                <Card style={active ? styles.selectedListCard : styles.listCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.pinTitleRow}>
                      <View
                        style={[
                          styles.pinDot,
                          { backgroundColor: MAP_PIN_COLORS[item.kind] },
                        ]}
                      />
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                    <Badge
                      label={item.kind}
                      tone={item.entityType === "campaign" ? "primary" : "info"}
                    />
                  </View>
                  <Text style={styles.itemSubtitle} numberOfLines={1}>
                    {item.subtitle}
                    {item.isApproximate ? " • Approx. city pin" : ""}
                  </Text>
                </Card>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {selectedItem ? (
        <Card style={styles.previewCard}>
          <View style={styles.rowBetween}>
            <View style={styles.pinTitleRow}>
              <View
                style={[
                  styles.pinDot,
                  { backgroundColor: MAP_PIN_COLORS[selectedItem.kind] },
                ]}
              />
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selectedItem.title}
              </Text>
            </View>
            <Pressable onPress={() => setSelectedId(null)} hitSlop={8}>
              <Ionicons name="close" size={20} color={Colors.textMuted} />
            </Pressable>
          </View>
          <View style={styles.previewMetaRow}>
            <Badge
              label={selectedItem.kind}
              tone={selectedItem.entityType === "campaign" ? "primary" : "info"}
            />
            <Text style={styles.previewSubtitle} numberOfLines={1}>
              {selectedItem.subtitle}
              {selectedItem.isApproximate ? " (approx.)" : ""}
            </Text>
          </View>
          <View style={styles.previewActions}>
            <Button
              title="View Details"
              onPress={() =>
                router.push(
                  selectedItem.entityType === "campaign"
                    ? `/campaigns/${selectedItem.entityId}`
                    : `/facilities/${selectedItem.entityId}`
                )
              }
              style={styles.previewBtn}
            />
            <Button
              title="Directions"
              variant="secondary"
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${selectedItem.latitude},${selectedItem.longitude}`
                )
              }
              style={styles.previewBtn}
            />
            {selectedItem.phone ? (
              <Button
                title="Call"
                variant="ghost"
                onPress={() => Linking.openURL(`tel:${selectedItem.phone}`)}
                style={styles.callBtn}
              />
            ) : null}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  topRow: { flexDirection: "row", alignItems: "flex-end", gap: Spacing.sm },
  searchWrap: { flex: 1, marginTop: -Spacing.lg },
  toggle: {
    flexDirection: "row",
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
    backgroundColor: Colors.surface,
    height: 44,
  },
  toggleBtn: {
    width: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleBtnActive: {
    backgroundColor: Colors.primary,
  },
  chipRow: { gap: Spacing.xs, paddingVertical: 2 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "700", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  emptyWrap: { flex: 1, justifyContent: "center", padding: Spacing.lg },
  mapContainer: { flex: 1, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.sm },
  listCard: { gap: 4 },
  selectedListCard: { gap: 4, borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  pinTitleRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, flex: 1 },
  pinDot: { width: 10, height: 10, borderRadius: Radius.full },
  itemTitle: { fontSize: 14, fontWeight: "700", color: Colors.text, flex: 1 },
  itemSubtitle: { fontSize: 12, color: Colors.textMuted },
  previewCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
    borderColor: Colors.primary,
  },
  previewTitle: { fontSize: 15, fontWeight: "700", color: Colors.text, flex: 1 },
  previewMetaRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  previewSubtitle: { fontSize: 13, color: Colors.textSecondary, flex: 1 },
  previewActions: { flexDirection: "row", gap: Spacing.sm },
  previewBtn: { flex: 1, height: 40 },
  callBtn: { height: 40, paddingHorizontal: Spacing.md },
});
