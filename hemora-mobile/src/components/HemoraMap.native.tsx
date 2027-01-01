import React from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import {
  type HemoraMapProps,
  MAP_PIN_COLORS,
  ZAMBIA_REGION,
} from "./HemoraMap.types";

export { type HemoraMapProps, type MapItem, type MapItemKind, MAP_PIN_COLORS, ZAMBIA_REGION } from "./HemoraMap.types";

export function HemoraMap({ items, selectedId, onSelect }: HemoraMapProps) {
  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={ZAMBIA_REGION}
        showsUserLocation={false}
        showsCompass
        showsScale
      >
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          return (
            <Marker
              key={item.id}
              coordinate={{ latitude: item.latitude, longitude: item.longitude }}
              title={item.title}
              description={
                item.isApproximate ? `${item.subtitle} (approx. location)` : item.subtitle
              }
              pinColor={MAP_PIN_COLORS[item.kind]}
              zIndex={isSelected ? 10 : 1}
              onPress={() => onSelect(item)}
            />
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 340,
    borderRadius: 14,
    overflow: "hidden",
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
});
