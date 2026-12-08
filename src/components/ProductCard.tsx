// src/components/ProductCard.tsx
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Producto } from '../types/product';

interface Props {
  producto: Producto;
  onPress: () => void;
}

export const ProductCard: React.FC<Props> = ({ producto, onPress }) => {
  const {
    nombre,
    precio,
    stock,
    imagen_url,
    incluye_instalacion,
    precio_instalacion,
    delivery_gratis,
  } = producto;

  const estaDisponible = stock > 0;
  const esPocoStock = estaDisponible && stock <= 3;

  const tieneInstalacion = Boolean(incluye_instalacion);
  const instalacionGratis = tieneInstalacion && Number(precio_instalacion ?? 0) <= 0;
  const tieneDeliveryGratis = Boolean(delivery_gratis);

  return (
    <TouchableOpacity
      style={styles.cardIndustrial}
      onPress={onPress}
      activeOpacity={0.88}
    >
      {/* Barra superior compacta solo con disponibilidad */}
      <View style={styles.headerTecnico}>
        <Text
          style={[
            styles.badgeDisponibilidad,
            !estaDisponible && styles.badgeAgotado,
            esPocoStock && styles.badgePocoStock,
          ]}
          numberOfLines={1}
        >
          {estaDisponible
            ? esPocoStock
              ? '● ÚLTIMAS UNIDADES'
              : '● DISPONIBLE'
            : '✕ NO DISPONIBLE'}
        </Text>
      </View>

      {/* Foto cuadrada adaptable sin recorte */}
      <View style={styles.contenedorFoto}>
        {imagen_url ? (
          <Image source={{ uri: imagen_url }} style={styles.imagen} resizeMode="contain" />
        ) : (
          <View style={styles.sinFoto}>
            <Text style={styles.sinFotoTexto}>CCSBIKER</Text>
          </View>
        )}
      </View>

      {/* Cuerpo compacto de tarjeta */}
      <View style={styles.cuerpo}>
        <View>
          <Text style={styles.nombre} numberOfLines={2}>
            {nombre.toUpperCase()}
          </Text>

          {(tieneInstalacion || tieneDeliveryGratis) && (
            <View style={styles.contenedorBadges}>
              {tieneInstalacion && (
                <View style={instalacionGratis ? styles.cajaBadgeGratis : styles.cajaInstalacion}>
                  <Text style={instalacionGratis ? styles.textoBadgeGratis : styles.textoInstalacion}>
                    {instalacionGratis ? '⚙ INSTALACIÓN GRATIS' : '⚙ INSTALACIÓN DISPONIBLE'}
                  </Text>
                </View>
              )}

              {tieneDeliveryGratis && (
                <View style={styles.cajaBadgeGratis}>
                  <Text style={styles.textoBadgeGratis}>✓ DELIVERY GRATIS</Text>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={styles.filaPrecioAccion}>
          <Text style={styles.precio}>${precio.toFixed(2)}</Text>
          <View style={styles.botonVerMini}>
            <Text style={styles.botonVerMiniTexto}>VER →</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardIndustrial: {
    flex: 1,
    backgroundColor: '#0D1117',
    borderWidth: 2,
    borderColor: '#252F42',
    borderRadius: 12,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '4px 4px 0px #FF6B00' } as any)
      : { elevation: 4 }),
  },
  headerTecnico: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#151D2A',
    borderBottomWidth: 1,
    borderBottomColor: '#252F42',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  badgeDisponibilidad: {
    color: '#10B981',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  badgePocoStock: {
    color: '#FF4444',
  },
  badgeAgotado: {
    color: '#6B7280',
  },
  contenedorFoto: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#070A0F',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2638',
    padding: 4,
  },
  imagen: {
    width: '100%',
    height: '100%',
  },
  sinFoto: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sinFotoTexto: {
    color: '#334155',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 2,
  },
  cuerpo: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 8,
  },
  nombre: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
    lineHeight: 17,
  },
  contenedorBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  cajaInstalacion: {
    backgroundColor: 'rgba(255, 107, 0, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 0, 0.4)',
    borderRadius: 6,
  },
  textoInstalacion: {
    color: '#FF8533',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  cajaBadgeGratis: {
    backgroundColor: 'rgba(22, 163, 74, 0.16)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#22C55E',
    borderRadius: 6,
  },
  textoBadgeGratis: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  filaPrecioAccion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#171E2B',
    gap: 6,
  },
  precio: {
    color: '#FF6B00',
    fontSize: 18,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  botonVerMini: {
    backgroundColor: '#171E2B',
    borderWidth: 1,
    borderColor: '#FF6B00',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  botonVerMiniTexto: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});