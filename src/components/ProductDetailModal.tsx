// src/components/ProductDetailModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  Image,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { INFO_MARCA } from '../constants/theme';
import { Producto } from '../types/product';

type FormaPago = 'Pago Móvil' | 'Divisas' | 'Binance';
const FORMAS_PAGO: FormaPago[] = ['Pago Móvil', 'Divisas', 'Binance'];

interface Props {
  producto: Producto | null;
  visible: boolean;
  onCerrar: () => void;
}

export const ProductDetailModal: React.FC<Props> = ({ producto, visible, onCerrar }) => {
  const [cantidad, setCantidad] = useState<number>(1);
  const [conInstalacion, setConInstalacion] = useState<boolean>(false);
  const [formaPago, setFormaPago] = useState<FormaPago | null>(null);
  const [alertaStock, setAlertaStock] = useState<string | null>(null);
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const [indiceFoto, setIndiceFoto] = useState<number>(0);
  const [proporcionFoto, setProporcionFoto] = useState<number>(4 / 3);

  const listaFotos = useMemo(() => {
    if (!producto) return [];
    if (producto.imagenes && producto.imagenes.length > 0) {
      return producto.imagenes.filter(Boolean);
    }
    return producto.imagen_url ? [producto.imagen_url] : [];
  }, [producto]);

  const listaCategorias = useMemo(() => {
    if (!producto) return [];
    return producto.categorias && producto.categorias.length > 0
      ? producto.categorias
      : [producto.categoria];
  }, [producto]);

  const fotoActualUrl = listaFotos[indiceFoto] || '';

  useEffect(() => {
    setCantidad(1);
    setConInstalacion(false);
    setFormaPago(null);
    setAlertaStock(null);
    setErrorPago(null);
    setIndiceFoto(0);
  }, [producto]);

  useEffect(() => {
    if (!fotoActualUrl) {
      setProporcionFoto(4 / 3);
      return;
    }

    let activo = true;
    Image.getSize(
      fotoActualUrl,
      (width, height) => {
        if (activo && width > 0 && height > 0) {
          const ratio = Math.min(Math.max(width / height, 0.75), 1.8);
          setProporcionFoto(ratio);
        }
      },
      () => {
        if (activo) setProporcionFoto(4 / 3);
      }
    );

    return () => {
      activo = false;
    };
  }, [fotoActualUrl]);

  if (!producto) return null;

  const {
    nombre,
    descripcion,
    precio,
    stock,
    precio_instalacion,
    incluye_instalacion = false,
    delivery_gratis = false,
  } = producto;

  const tieneInstalacion = Boolean(incluye_instalacion);
  const costoInstalacion = Number(precio_instalacion ?? 0);
  const instalacionGratis = tieneInstalacion && costoInstalacion <= 0;
  const tieneDeliveryGratis = Boolean(delivery_gratis);

  const esAgotado = stock <= 0;
  const esCritico = stock > 0 && stock <= 3;

  const fotoAnterior = () => {
    setIndiceFoto((prev) => (prev === 0 ? listaFotos.length - 1 : prev - 1));
  };

  const fotoSiguiente = () => {
    setIndiceFoto((prev) => (prev === listaFotos.length - 1 ? 0 : prev + 1));
  };

  const decrementar = () => {
    if (cantidad > 1) {
      setCantidad(cantidad - 1);
      setAlertaStock(null);
    }
  };

  const incrementar = () => {
    if (cantidad < stock) {
      setCantidad(cantidad + 1);
      setAlertaStock(null);
    } else {
      setAlertaStock(`Solo disponemos de ${stock} unidades.`);
    }
  };

  const seleccionarFormaPago = (metodo: FormaPago) => {
    setFormaPago(metodo);
    setErrorPago(null);
  };

  const aplicaInstalacion = tieneInstalacion && conInstalacion;
  const precioUnitario = precio + (aplicaInstalacion ? costoInstalacion : 0);
  const total = precioUnitario * cantidad;

  const enviarPedidoWhatsApp = () => {
    if (!formaPago) {
      setErrorPago('Selecciona una forma de pago (Pago Móvil, Divisas o Binance).');
      return;
    }

    const lineaInstalacion = aplicaInstalacion
      ? instalacionGratis
        ? 'Instalación: Sí (GRATIS)\n'
        : `Instalación: Sí (+$${(costoInstalacion * cantidad).toFixed(2)} USD)\n`
      : '';

    const mensaje = encodeURIComponent(
      `Hola ${INFO_MARCA.nombre}, vengo desde su catálogo web y deseo encargar:\n\n` +
        `Producto: ${nombre}\n` +
        `Cantidad: ${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'}\n` +
        `${lineaInstalacion}` +
        `Forma de pago: ${formaPago}\n` +
        `Total: $${total.toFixed(2)} USD\n\n` +
        `Me gustaría confirmar disponibilidad y conocer más detalles del producto.`
    );

    const url = `https://wa.me/${INFO_MARCA.whatsappTelefono}?text=${mensaje}`;
    Linking.openURL(url).catch((err) => console.error('Error al abrir WhatsApp:', err));
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onCerrar}>
      <View style={styles.overlay}>
        <View style={styles.modalContainerIndustrial}>
          {/* Header Superior del Modal Industrial */}
          <View style={styles.headerModal}>
            <Text style={styles.headerCategoria} numberOfLines={1}>
              // FICHA TÉCNICA: {listaCategorias.join(' · ').toUpperCase()}
            </Text>
            <TouchableOpacity style={styles.botonCerrar} onPress={onCerrar}>
              <Text style={styles.textoCerrar}>[ CERRAR ✕ ]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {/* Foto principal adaptable sin recorte */}
            <View style={[styles.contenedorFoto, { aspectRatio: proporcionFoto, maxHeight: 340 }]}>
              {fotoActualUrl ? (
                <Image source={{ uri: fotoActualUrl }} style={styles.imagen} resizeMode="contain" />
              ) : (
                <View style={styles.sinFoto}>
                  <Text style={styles.sinFotoTexto}>CCSBIKER</Text>
                </View>
              )}

              {listaFotos.length > 1 && (
                <>
                  <TouchableOpacity style={[styles.flechaGaleria, styles.flechaIzquierda]} onPress={fotoAnterior}>
                    <Text style={styles.textoFlecha}>‹</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={[styles.flechaGaleria, styles.flechaDerecha]} onPress={fotoSiguiente}>
                    <Text style={styles.textoFlecha}>›</Text>
                  </TouchableOpacity>

                  <View style={styles.contadorFotos}>
                    <Text style={styles.textoContadorFotos}>
                      {indiceFoto + 1} / {listaFotos.length}
                    </Text>
                  </View>
                </>
              )}
            </View>

            {/* Tira de miniaturas si hay más de 1 foto */}
            {listaFotos.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tiraMiniaturas}
              >
                {listaFotos.map((url, idx) => {
                  const activa = idx === indiceFoto;
                  return (
                    <TouchableOpacity
                      key={`${url}-${idx}`}
                      style={[styles.miniaturaItem, activa && styles.miniaturaItemActiva]}
                      onPress={() => setIndiceFoto(idx)}
                      activeOpacity={0.85}
                    >
                      <Image source={{ uri: url }} style={styles.miniaturaImagen} resizeMode="cover" />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.cuerpo}>
              <Text style={styles.nombre}>{nombre.toUpperCase()}</Text>

              <View style={styles.filaBase}>
                <View style={styles.cajaEstadoStock}>
                  <Text style={[styles.estadoStockTexto, esCritico && styles.estadoStockCritico]}>
                    {esAgotado ? 'ESTADO: AGOTADO' : esCritico ? `¡ALERTA: SOLO ${stock} DISP.!` : `ESTADO: ${stock} DISPONIBLES`}
                  </Text>
                </View>
                <Text style={styles.precioBase}>${precio.toFixed(2)}</Text>
              </View>

              {tieneDeliveryGratis && (
                <View style={styles.cajaDeliveryGratis}>
                  <Text style={styles.textoDeliveryGratis}>✓ DELIVERY GRATIS</Text>
                </View>
              )}

              {descripcion ? (
                <View style={styles.seccionDetalle}>
                  <Text style={styles.etiquetaSeccion}>ESPECIFICACIONES / COMPATIBILIDAD:</Text>
                  <Text style={styles.textoDescripcion}>{descripcion}</Text>
                </View>
              ) : null}

              {tieneInstalacion && !esAgotado && (
                <View style={styles.seccionInstalacion}>
                  <Text style={styles.etiquetaSeccion}>SERVICIO DE INSTALACIÓN:</Text>
                  <View style={styles.selectorInstalacion}>
                    <TouchableOpacity
                      style={[styles.opcionInstalacion, !conInstalacion && styles.opcionInstalacionActiva]}
                      onPress={() => setConInstalacion(false)}
                    >
                      <Text style={[styles.textoOpcion, !conInstalacion && styles.textoOpcionActiva]}>
                        SOLO PRODUCTO (${precio.toFixed(2)})
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.opcionInstalacion, conInstalacion && styles.opcionInstalacionActiva]}
                      onPress={() => setConInstalacion(true)}
                    >
                      <Text style={[styles.textoOpcion, conInstalacion && styles.textoOpcionActiva]}>
                        {instalacionGratis
                          ? '+ INSTALACIÓN GRATIS'
                          : `+ INSTALACIÓN (+$${costoInstalacion})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {!esAgotado && (
                <View style={styles.seccionCantidad}>
                  <Text style={styles.etiquetaSeccion}>CANTIDAD A ENCARGAR:</Text>
                  <View style={styles.filaControlesCantidad}>
                    <TouchableOpacity
                      style={[styles.btnCantidad, cantidad <= 1 && styles.btnDeshabilitado]}
                      onPress={decrementar}
                      disabled={cantidad <= 1}
                    >
                      <Text style={styles.btnCantidadTexto}>−</Text>
                    </TouchableOpacity>

                    <View style={styles.cajaCantidad}>
                      <Text style={styles.cantidadNumero}>{cantidad}</Text>
                    </View>

                    <TouchableOpacity
                      style={[styles.btnCantidad, cantidad >= stock && styles.btnDeshabilitado]}
                      onPress={incrementar}
                      disabled={cantidad >= stock}
                    >
                      <Text style={styles.btnCantidadTexto}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {alertaStock && (
                <View style={styles.cajaAlertaStock}>
                  <Text style={styles.textoAlertaStock}>⚠ {alertaStock.toUpperCase()}</Text>
                </View>
              )}

              {!esAgotado && (
                <View style={styles.seccionPago}>
                  <Text style={styles.etiquetaSeccion}>FORMA DE PAGO:</Text>
                  <View style={styles.selectorPago}>
                    {FORMAS_PAGO.map((metodo) => {
                      const activo = formaPago === metodo;
                      return (
                        <TouchableOpacity
                          key={metodo}
                          style={[
                            styles.opcionPago,
                            activo && styles.opcionPagoActiva,
                            errorPago && !formaPago && styles.opcionPagoError,
                          ]}
                          onPress={() => seleccionarFormaPago(metodo)}
                          activeOpacity={0.85}
                        >
                          <Text style={[styles.textoOpcionPago, activo && styles.textoOpcionPagoActiva]}>
                            {metodo.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <View style={styles.seccionFinal}>
                <View>
                  <Text style={styles.etiquetaTotal}>TOTAL ESTIMADO:</Text>
                  <Text style={styles.montoTotal}>${total.toFixed(2)} USD</Text>
                </View>

                {errorPago && (
                  <View style={styles.cajaAlertaStock}>
                    <Text style={styles.textoAlertaStock}>⚠ {errorPago.toUpperCase()}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.botonWhatsAppIndustrial, esAgotado && styles.botonAgotado]}
                  onPress={enviarPedidoWhatsApp}
                  disabled={esAgotado}
                  activeOpacity={0.85}
                >
                  <Text style={styles.textoBotonWhatsApp}>
                    {esAgotado ? 'PIEZA AGOTADA' : 'PEDIR POR WHATSAPP →'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainerIndustrial: {
    backgroundColor: '#0D1117',
    borderWidth: 2,
    borderColor: '#252F42',
    borderRadius: 0,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '6px 6px 0px #FF6B00' } as any)
      : { elevation: 6 }),
  },
  headerModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#151D2A',
    borderBottomWidth: 1,
    borderBottomColor: '#252F42',
    gap: 8,
  },
  headerCategoria: {
    flex: 1,
    color: '#FF6B00',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  botonCerrar: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  textoCerrar: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  scroll: {
    paddingBottom: 20,
  },
  contenedorFoto: {
    width: '100%',
    minHeight: 200,
    backgroundColor: '#05070A',
    borderBottomWidth: 1,
    borderBottomColor: '#252F42',
    position: 'relative',
    padding: 6,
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
    fontSize: 20,
    letterSpacing: 2,
  },
  flechaGaleria: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 36,
    height: 40,
    backgroundColor: 'rgba(13, 17, 23, 0.85)',
    borderWidth: 1,
    borderColor: '#FF6B00',
    justifyContent: 'center',
    alignItems: 'center',
  },
  flechaIzquierda: {
    left: 10,
  },
  flechaDerecha: {
    right: 10,
  },
  textoFlecha: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 26,
  },
  contadorFotos: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(13, 17, 23, 0.88)',
    borderWidth: 1,
    borderColor: '#252F42',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  textoContadorFotos: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  tiraMiniaturas: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  miniaturaItem: {
    width: 58,
    height: 58,
    borderWidth: 1,
    borderColor: '#252F42',
    backgroundColor: '#070A0F',
  },
  miniaturaItemActiva: {
    borderWidth: 2,
    borderColor: '#FF6B00',
  },
  miniaturaImagen: {
    width: '100%',
    height: '100%',
  },
  cuerpo: {
    padding: 16,
  },
  nombre: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  filaBase: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2638',
  },
  cajaEstadoStock: {
    backgroundColor: '#151D2A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#252F42',
  },
  estadoStockTexto: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  estadoStockCritico: {
    color: '#FF4444',
  },
  precioBase: {
    color: '#FF6B00',
    fontSize: 24,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cajaDeliveryGratis: {
    backgroundColor: 'rgba(22, 163, 74, 0.16)',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  textoDeliveryGratis: {
    color: '#4ADE80',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  seccionDetalle: {
    marginBottom: 16,
  },
  etiquetaSeccion: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  textoDescripcion: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
  },
  seccionInstalacion: {
    backgroundColor: '#121722',
    padding: 12,
    borderWidth: 1,
    borderColor: '#252F42',
    marginBottom: 16,
  },
  selectorInstalacion: {
    flexDirection: 'row',
    gap: 8,
  },
  opcionInstalacion: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#1A2232',
    borderWidth: 1,
    borderColor: '#2E3B52',
    alignItems: 'center',
  },
  opcionInstalacionActiva: {
    backgroundColor: 'rgba(255, 107, 0, 0.2)',
    borderColor: '#FF6B00',
  },
  textoOpcion: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  textoOpcionActiva: {
    color: '#FF8533',
    fontWeight: '900',
  },
  seccionCantidad: {
    marginBottom: 16,
  },
  filaControlesCantidad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnCantidad: {
    width: 44,
    height: 44,
    backgroundColor: '#171E2B',
    borderWidth: 1,
    borderColor: '#FF6B00',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDeshabilitado: {
    opacity: 0.3,
  },
  btnCantidadTexto: {
    color: '#F8FAFC',
    fontSize: 24,
    fontWeight: '700',
  },
  cajaCantidad: {
    minWidth: 50,
    height: 44,
    backgroundColor: '#070A0F',
    borderWidth: 1,
    borderColor: '#252F42',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  cantidadNumero: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cajaAlertaStock: {
    backgroundColor: '#450A0A',
    borderWidth: 1,
    borderColor: '#DC2626',
    padding: 10,
    marginBottom: 12,
  },
  textoAlertaStock: {
    color: '#FF6B6B',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  seccionPago: {
    backgroundColor: '#121722',
    padding: 12,
    borderWidth: 1,
    borderColor: '#252F42',
    marginBottom: 16,
  },
  selectorPago: {
    flexDirection: 'row',
    gap: 8,
  },
  opcionPago: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    backgroundColor: '#1A2232',
    borderWidth: 1,
    borderColor: '#2E3B52',
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcionPagoActiva: {
    backgroundColor: 'rgba(255, 107, 0, 0.2)',
    borderColor: '#FF6B00',
  },
  opcionPagoError: {
    borderColor: '#EF4444',
  },
  textoOpcionPago: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  textoOpcionPagoActiva: {
    color: '#FF8533',
    fontWeight: '900',
  },
  seccionFinal: {
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: '#252F42',
    gap: 12,
  },
  etiquetaTotal: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  montoTotal: {
    color: '#F8FAFC',
    fontSize: 26,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
  },
  botonWhatsAppIndustrial: {
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingVertical: 14,
    alignItems: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '4px 4px 0px #0F5132' } as any)
      : { elevation: 4 }),
  },
  botonAgotado: {
    backgroundColor: '#262626',
    borderColor: '#404040',
  },
  textoBotonWhatsApp: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});