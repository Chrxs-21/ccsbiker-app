// src/views/AdminView.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  ScrollView,
  Platform,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PALETA, INFO_MARCA } from '../constants/theme';
import { Producto, Categoria, CategoriaProducto } from '../types/product';
import {
  obtenerProductos,
  incrementarStock,
  decrementarStock,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  subirImagenProducto,
} from '../services/productsService';
import {
  obtenerCategorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
} from '../services/categoriesService';

const PIN_CORRECTO = process.env.EXPO_PUBLIC_ADMIN_PIN || '';
const STORAGE_KEY_AUTH = '@ccsbiker_admin_auth';

interface FotoItem {
  id: string;
  uri: string;
  esNueva: boolean;
  mimeType?: string | null;
}

interface Props {
  alSalir: () => void;
}

export const AdminView: React.FC<Props> = ({ alSalir }) => {
  // Estados de autenticación
  const [autenticado, setAutenticado] = useState<boolean>(false);
  const [pinIngresado, setPinIngresado] = useState<string>('');
  const [mostrarClave, setMostrarClave] = useState<boolean>(false);
  const [errorPin, setErrorPin] = useState<boolean>(false);
  const [errorConfigPin, setErrorConfigPin] = useState<boolean>(false);
  const [verificandoSesion, setVerificandoSesion] = useState<boolean>(true);

  // Estados de productos, categorías y taller
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState<boolean>(false);
  const [busqueda, setBusqueda] = useState<string>('');
  const [filtroAlerta, setFiltroAlerta] = useState<'todos' | 'criticos' | 'agotados'>('todos');
  const [idConfirmandoEliminar, setIdConfirmandoEliminar] = useState<string | null>(null);

  // Estados para Modal de Agregar / Editar Producto
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [productoEnEdicion, setProductoEnEdicion] = useState<Producto | null>(null);
  const [formNombre, setFormNombre] = useState<string>('');
  const [formCategorias, setFormCategorias] = useState<CategoriaProducto[]>(['herrajes']);
  const [formPrecio, setFormPrecio] = useState<string>('');
  const [formStock, setFormStock] = useState<string>('');
  const [formInstalacion, setFormInstalacion] = useState<boolean>(true);
  const [formInstalacionGratis, setFormInstalacionGratis] = useState<boolean>(false);
  const [formPrecioInstalacion, setFormPrecioInstalacion] = useState<string>('10');
  const [formDeliveryGratis, setFormDeliveryGratis] = useState<boolean>(false);
  const [formFotos, setFormFotos] = useState<FotoItem[]>([]);
  const [formDescripcion, setFormDescripcion] = useState<string>('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [guardandoForm, setGuardandoForm] = useState<boolean>(false);

  // Estados para Gestión Dinámica de Categorías dentro del Modal
  const [gestionandoCategorias, setGestionandoCategorias] = useState<boolean>(false);
  const [nuevaCategoriaNombre, setNuevaCategoriaNombre] = useState<string>('');
  const [categoriaEditando, setCategoriaEditando] = useState<Categoria | null>(null);
  const [nombreEditandoCategoria, setNombreEditandoCategoria] = useState<string>('');
  const [procesandoCategoria, setProcesandoCategoria] = useState<boolean>(false);
  const [errorCategoria, setErrorCategoria] = useState<string | null>(null);

  useEffect(() => {
    comprobarSesionGuardada();
  }, []);

  const comprobarSesionGuardada = async () => {
    try {
      const sesion = await AsyncStorage.getItem(STORAGE_KEY_AUTH);
      if (sesion === 'true') {
        setAutenticado(true);
        cargarInventarioTaller();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setVerificandoSesion(false);
    }
  };

  const verificarPin = async () => {
    if (!PIN_CORRECTO) {
      setErrorConfigPin(true);
      return;
    }

    if (pinIngresado.trim() === PIN_CORRECTO.trim()) {
      setErrorPin(false);
      setErrorConfigPin(false);
      setAutenticado(true);
      await AsyncStorage.setItem(STORAGE_KEY_AUTH, 'true');
      cargarInventarioTaller();
    } else {
      setErrorPin(true);
    }
  };

  const cerrarSesionTaller = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY_AUTH);
    setAutenticado(false);
    setPinIngresado('');
  };

  const cargarInventarioTaller = async () => {
    try {
      setCargando(true);
      const [prods, cats] = await Promise.all([
        obtenerProductos('todas'),
        obtenerCategorias(),
      ]);
      setProductos(prods);
      setCategorias(cats);
    } catch (err) {
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  const recargarCategorias = async () => {
    const cats = await obtenerCategorias();
    setCategorias(cats);
    return cats;
  };

  const manejarSubirStock = async (prod: Producto) => {
    const stockAnterior = prod.stock;
    setProductos(prev => prev.map(p => (p.id === prod.id ? { ...p, stock: p.stock + 1 } : p)));
    try {
      await incrementarStock(prod.id, stockAnterior);
    } catch (err) {
      setProductos(prev => prev.map(p => (p.id === prod.id ? { ...p, stock: stockAnterior } : p)));
    }
  };

  const manejarBajarStock = async (prod: Producto) => {
    if (prod.stock <= 0) return;
    const stockAnterior = prod.stock;
    setProductos(prev => prev.map(p => (p.id === prod.id ? { ...p, stock: Math.max(0, p.stock - 1) } : p)));
    try {
      await decrementarStock(prod.id, stockAnterior);
    } catch (err) {
      setProductos(prev => prev.map(p => (p.id === prod.id ? { ...p, stock: stockAnterior } : p)));
    }
  };

  const elegirFotosGaleria = async () => {
    try {
      setErrorFormulario(null);

      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          setErrorFormulario('Permiso denegado. Habilita el acceso a fotos en tu teléfono.');
          return;
        }
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.75,
      });

      if (!resultado.canceled && resultado.assets && resultado.assets.length > 0) {
        const nuevasFotos: FotoItem[] = resultado.assets.map((asset, idx) => ({
          id: `nueva-${Date.now()}-${idx}-${Math.random()}`,
          uri: asset.uri,
          esNueva: true,
          mimeType: asset.mimeType,
        }));
        setFormFotos(prev => [...prev, ...nuevasFotos]);
      }
    } catch (err) {
      console.error('Error al seleccionar imágenes:', err);
      setErrorFormulario('No se pudo abrir la galería/archivos.');
    }
  };

  const quitarFoto = (idFoto: string) => {
    setFormFotos(prev => prev.filter(f => f.id !== idFoto));
  };

  const establecerComoPortada = (index: number) => {
    if (index === 0) return;
    setFormFotos(prev => {
      const copia = [...prev];
      const [elegida] = copia.splice(index, 1);
      return [elegida, ...copia];
    });
  };

  // Alternar selección múltiple de categorías para el producto
  const toggleCategoriaProducto = (slug: string) => {
    setFormCategorias(prev =>
      prev.includes(slug) ? prev.filter(c => c !== slug) : [...prev, slug]
    );
  };

  // Alternar switch de Instalación GRATIS
  const toggleInstalacionGratis = (esGratis: boolean) => {
    setFormInstalacionGratis(esGratis);
    if (esGratis) {
      setFormPrecioInstalacion('0');
    } else if (!formPrecioInstalacion || parseFloat(formPrecioInstalacion) <= 0) {
      setFormPrecioInstalacion('10');
    }
  };

  // ==========================================
  // ACCIONES DE CATEGORÍAS (CREAR / EDITAR / BORRAR)
  // ==========================================
  const manejarCrearCategoria = async () => {
    if (!nuevaCategoriaNombre.trim()) {
      setErrorCategoria('Escribe un nombre para la nueva categoría.');
      return;
    }
    try {
      setProcesandoCategoria(true);
      setErrorCategoria(null);
      const creada = await crearCategoria(nuevaCategoriaNombre);
      await recargarCategorias();
      setFormCategorias(prev => (prev.includes(creada.slug) ? prev : [...prev, creada.slug]));
      setNuevaCategoriaNombre('');
    } catch (e: any) {
      setErrorCategoria(e.message || 'No se pudo crear la categoría.');
    } finally {
      setProcesandoCategoria(false);
    }
  };

  const manejarRenombrarCategoria = async () => {
    if (!categoriaEditando) return;
    if (!nombreEditandoCategoria.trim()) {
      setErrorCategoria('El nombre no puede quedar vacío.');
      return;
    }
    try {
      setProcesandoCategoria(true);
      setErrorCategoria(null);
      const actualizada = await actualizarCategoria(
        categoriaEditando.id,
        categoriaEditando.slug,
        nombreEditandoCategoria
      );
      setFormCategorias(prev =>
        prev.map(c => (c === categoriaEditando.slug ? actualizada.slug : c))
      );
      setCategoriaEditando(null);
      setNombreEditandoCategoria('');
      await cargarInventarioTaller();
    } catch (e: any) {
      setErrorCategoria(e.message || 'No se pudo actualizar la categoría.');
    } finally {
      setProcesandoCategoria(false);
    }
  };

  const manejarEliminarCategoria = async (cat: Categoria) => {
    try {
      setProcesandoCategoria(true);
      setErrorCategoria(null);
      await eliminarCategoria(cat.id, cat.slug);
      await recargarCategorias();
      setFormCategorias(prev => prev.filter(c => c !== cat.slug));
      if (categoriaEditando?.id === cat.id) {
        setCategoriaEditando(null);
      }
    } catch (e: any) {
      setErrorCategoria(e.message || 'No se pudo borrar la categoría.');
    } finally {
      setProcesandoCategoria(false);
    }
  };

  const abrirModalCrear = () => {
    setProductoEnEdicion(null);
    setFormNombre('');
    setFormCategorias(categorias[0]?.slug ? [categorias[0].slug] : ['herrajes']);
    setFormPrecio('');
    setFormStock('1');
    setFormInstalacion(true);
    setFormInstalacionGratis(false);
    setFormPrecioInstalacion('10');
    setFormDeliveryGratis(false);
    setFormFotos([]);
    setFormDescripcion('');
    setErrorFormulario(null);
    setGestionandoCategorias(false);
    setErrorCategoria(null);
    setCategoriaEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (prod: Producto) => {
    setProductoEnEdicion(prod);
    setFormNombre(prod.nombre);

    const catsProducto =
      prod.categorias && prod.categorias.length > 0
        ? prod.categorias
        : prod.categoria
        ? [prod.categoria]
        : [];
    setFormCategorias(catsProducto);

    setFormPrecio(prod.precio.toString());
    setFormStock(prod.stock.toString());

    const tieneInst = !!prod.incluye_instalacion;
    const precioInst = Number(prod.precio_instalacion ?? 10);
    setFormInstalacion(tieneInst);
    setFormInstalacionGratis(tieneInst && precioInst <= 0);
    setFormPrecioInstalacion((tieneInst ? precioInst : 10).toString());
    setFormDeliveryGratis(!!prod.delivery_gratis);

    const urlsExistentes =
      prod.imagenes && prod.imagenes.length > 0
        ? prod.imagenes.filter(Boolean)
        : prod.imagen_url
        ? [prod.imagen_url]
        : [];

    setFormFotos(
      urlsExistentes.map((url, idx) => ({
        id: `existente-${idx}-${Date.now()}`,
        uri: url,
        esNueva: false,
      }))
    );

    setFormDescripcion(prod.descripcion || '');
    setErrorFormulario(null);
    setGestionandoCategorias(false);
    setErrorCategoria(null);
    setCategoriaEditando(null);
    setModalAbierto(true);
  };

  const guardarProducto = async () => {
    if (!formNombre.trim()) {
      setErrorFormulario('Debes ingresar el nombre del accesorio o pieza.');
      return;
    }

    if (formCategorias.length === 0) {
      setErrorFormulario('Debes seleccionar al menos una categoría para el producto.');
      return;
    }

    const precioNum = parseFloat(formPrecio);
    if (isNaN(precioNum) || precioNum < 0) {
      setErrorFormulario('Ingresa un precio válido en USD.');
      return;
    }

    const stockNum = parseInt(formStock, 10);
    const stockFinal = isNaN(stockNum) || stockNum < 0 ? 0 : stockNum;
    const instalacionNum = formInstalacionGratis
      ? 0
      : Math.max(0, parseFloat(formPrecioInstalacion) || 0);

    try {
      setGuardandoForm(true);
      setErrorFormulario(null);

      const urlsFinales = await Promise.all(
        formFotos.map(async foto => {
          if (foto.esNueva) {
            return await subirImagenProducto(foto.uri, foto.mimeType);
          }
          return foto.uri;
        })
      );

      const payload = {
        nombre: formNombre.trim(),
        categoria: formCategorias[0],
        categorias: formCategorias,
        precio: precioNum,
        stock: stockFinal,
        incluye_instalacion: formInstalacion,
        precio_instalacion: formInstalacion ? instalacionNum : 0,
        delivery_gratis: formDeliveryGratis,
        imagen_url: urlsFinales[0] || '',
        imagenes: urlsFinales,
        descripcion: formDescripcion.trim(),
      };

      if (productoEnEdicion) {
        await actualizarProducto(productoEnEdicion.id, payload);
      } else {
        await crearProducto(payload);
      }

      setModalAbierto(false);
      cargarInventarioTaller();
    } catch (e: any) {
      setErrorFormulario('Error al guardar: ' + (e.message || 'Verifica tu conexión.'));
    } finally {
      setGuardandoForm(false);
    }
  };

  const ejecutarEliminar = async (id: string) => {
    try {
      await eliminarProducto(id);
      setIdConfirmandoEliminar(null);
      cargarInventarioTaller();
    } catch (err) {
      console.error('Error al eliminar:', err);
    }
  };

  const totalProductos = productos.length;
  const totalCriticos = productos.filter(p => p.stock > 0 && p.stock <= INFO_MARCA.umbralStockCritico).length;
  const totalAgotados = productos.filter(p => p.stock === 0).length;

  const productosFiltrados = useMemo(() => {
    return productos.filter(p => {
      const coincideTexto = !busqueda.trim() || p.nombre.toLowerCase().includes(busqueda.toLowerCase());
      if (!coincideTexto) return false;
      if (filtroAlerta === 'criticos') return p.stock > 0 && p.stock <= INFO_MARCA.umbralStockCritico;
      if (filtroAlerta === 'agotados') return p.stock === 0;
      return true;
    });
  }, [productos, busqueda, filtroAlerta]);

  if (verificandoSesion) {
    return (
      <View style={styles.pantallaCentro}>
        <ActivityIndicator size="large" color={PALETA.naranjaPrimario} />
      </View>
    );
  }

  if (!autenticado) {
    return (
      <View style={styles.pantallaBloqueo}>
        <View style={styles.cajaLogin}>
          <Text style={styles.candadoIcono}>🔒</Text>
          <Text style={styles.loginTitulo}>PANEL PRIVADO DE TALLER</Text>
          <Text style={styles.loginSubtitulo}>CCSBIKER · CONTROL DE STOCK</Text>

          <View style={styles.contenedorInputClave}>
            <TextInput
              style={[styles.inputPin, errorPin && styles.inputPinError]}
              placeholder="Ingrese clave de taller"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="default"
              secureTextEntry={!mostrarClave}
              value={pinIngresado}
              onChangeText={t => {
                setPinIngresado(t);
                setErrorPin(false);
                setErrorConfigPin(false);
              }}
              onSubmitEditing={verificarPin}
              maxLength={32}
            />
            <TouchableOpacity
              style={styles.botonOjo}
              onPress={() => setMostrarClave(!mostrarClave)}
            >
              <Text style={{ fontSize: 16 }}>{mostrarClave ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>

          {errorConfigPin && (
            <Text style={styles.textoPinError}>
              ⚠ ERROR: FALTA EXPO_PUBLIC_ADMIN_PIN EN .ENV
            </Text>
          )}

          {errorPin && (
            <Text style={styles.textoPinError}>⚠ CLAVE INCORRECTA. INTENTE DE NUEVO.</Text>
          )}

          <TouchableOpacity style={styles.botonDesbloquear} onPress={verificarPin}>
            <Text style={styles.botonDesbloquearTexto}>DESBLOQUEAR TALLER →</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.botonVolverPublico} onPress={alSalir}>
            <Text style={styles.textoVolverPublico}>← Volver a la Tienda Pública</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.contenedor}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topBarTitulo}>PANEL TALLER CCSBIKER</Text>
          <Text style={styles.topBarSub}>ADMINISTRACIÓN RÁPIDA DE INVENTARIO</Text>
        </View>

        <View style={styles.accionesTop}>
          <TouchableOpacity style={styles.btnVerTienda} onPress={alSalir}>
            <Text style={styles.btnVerTiendaTexto}>Ver Tienda</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnCerrarSesion} onPress={cerrarSesionTaller}>
            <Text style={styles.btnCerrarSesionTexto}>Salir ✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filaMetricas}>
        <TouchableOpacity
          style={[styles.tarjetaMetrica, filtroAlerta === 'todos' && styles.tarjetaMetricaActiva]}
          onPress={() => setFiltroAlerta('todos')}
        >
          <Text style={styles.metricaValor}>{totalProductos}</Text>
          <Text style={styles.metricaEtiqueta}>TOTAL PIEZAS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tarjetaMetrica, styles.tarjetaMetricaRoja, filtroAlerta === 'criticos' && styles.tarjetaMetricaRojaActiva]}
          onPress={() => setFiltroAlerta('criticos')}
        >
          <Text style={styles.metricaValorRojo}>{totalCriticos}</Text>
          <Text style={styles.metricaEtiquetaRoja}>⚠ STOCK ≤ 3</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tarjetaMetrica, filtroAlerta === 'agotados' && styles.tarjetaMetricaActiva]}
          onPress={() => setFiltroAlerta('agotados')}
        >
          <Text style={styles.metricaValorAgotado}>{totalAgotados}</Text>
          <Text style={styles.metricaEtiqueta}>AGOTADOS</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.barraAcciones}>
        <TextInput
          style={styles.buscadorTaller}
          placeholder="Buscar pieza para modificar stock..."
          placeholderTextColor="#64748B"
          value={busqueda}
          onChangeText={setBusqueda}
        />

        <TouchableOpacity style={styles.btnNuevoProducto} onPress={abrirModalCrear}>
          <Text style={styles.btnNuevoProductoTexto}>+ NUEVO REPUESTO / ACCESORIO</Text>
        </TouchableOpacity>
      </View>

      {cargando ? (
        <View style={styles.pantallaCentro}>
          <ActivityIndicator size="large" color={PALETA.naranjaPrimario} />
        </View>
      ) : productosFiltrados.length === 0 ? (
        <View style={styles.pantallaCentro}>
          <Text style={{ color: '#64748B' }}>No hay piezas con este filtro.</Text>
        </View>
      ) : (
        <FlatList
          data={productosFiltrados}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listaTaller}
          renderItem={({ item }) => {
            const esCritico = item.stock > 0 && item.stock <= INFO_MARCA.umbralStockCritico;
            const esAgotado = item.stock === 0;
            const confirmando = idConfirmandoEliminar === item.id;
            const cantidadFotos = item.imagenes?.length || (item.imagen_url ? 1 : 0);
            const listaCats =
              item.categorias && item.categorias.length > 0
                ? item.categorias
                : [item.categoria];

            return (
              <View style={[styles.filaProducto, esCritico && styles.filaProductoCritica]}>
                <View style={styles.infoFila}>
                  {item.imagen_url ? (
                    <Image source={{ uri: item.imagen_url }} style={styles.miniatura} resizeMode="cover" />
                  ) : (
                    <View style={[styles.miniatura, styles.miniaturaVacia]}>
                      <Text style={styles.miniaturaVaciaTexto}>CCS</Text>
                    </View>
                  )}
                  <View style={styles.textosFila}>
                    <Text style={styles.categoriaTag} numberOfLines={1}>
                      // {listaCats.join(' · ').toUpperCase()} · {cantidadFotos} {cantidadFotos === 1 ? 'FOTO' : 'FOTOS'}
                    </Text>
                    <Text style={styles.nombrePieza} numberOfLines={1}>{item.nombre}</Text>
                    <Text style={styles.precioPieza}>${item.precio.toFixed(2)} USD</Text>
                  </View>
                </View>

                <View style={styles.seccionStockRapido}>
                  <Text style={styles.etiquetaStockTaller}>STOCK DISPONIBLE:</Text>
                  <View style={styles.controlesTouch}>
                    <TouchableOpacity
                      style={[styles.btnStockTouch, esAgotado && styles.btnDeshabilitado]}
                      onPress={() => manejarBajarStock(item)}
                      disabled={esAgotado}
                    >
                      <Text style={styles.btnStockTouchTexto}>−</Text>
                    </TouchableOpacity>

                    <View style={[styles.cajaNumeroStock, esCritico && styles.cajaNumeroStockCritico]}>
                      <Text style={[styles.numeroStock, esCritico && styles.numeroStockCritico]}>
                        {item.stock}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.btnStockTouch}
                      onPress={() => manejarSubirStock(item)}
                    >
                      <Text style={styles.btnStockTouchTexto}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {confirmando ? (
                  <View style={styles.filaConfirmarBorrar}>
                    <Text style={styles.textoConfirmarBorrar}>¿Eliminar esta pieza?</Text>
                    <TouchableOpacity
                      style={styles.btnConfirmarSi}
                      onPress={() => ejecutarEliminar(item.id)}
                    >
                      <Text style={styles.btnConfirmarSiTexto}>SÍ, BORRAR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.btnConfirmarNo}
                      onPress={() => setIdConfirmandoEliminar(null)}
                    >
                      <Text style={styles.btnConfirmarNoTexto}>NO</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.filaBotonesAccion}>
                    <TouchableOpacity style={styles.btnAccionEditar} onPress={() => abrirModalEditar(item)}>
                      <Text style={styles.btnAccionTexto}>EDITAR DETALLES</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.btnAccionBorrar}
                      onPress={() => setIdConfirmandoEliminar(item.id)}
                    >
                      <Text style={styles.btnAccionBorrarTexto}>✕</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* MODAL AGREGAR / EDITAR ACCESORIO */}
      <Modal visible={modalAbierto} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContenido}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>
                {productoEnEdicion ? 'EDITAR ACCESORIO' : '+ AGREGAR NUEVO ACCESORIO'}
              </Text>
              <TouchableOpacity onPress={() => setModalAbierto(false)} disabled={guardandoForm}>
                <Text style={{ color: '#94A3B8', fontWeight: 'bold', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalForm}>
              <Text style={styles.labelForm}>
                FOTOS DEL PRODUCTO ({formFotos.length}) {formFotos.length > 1 ? '· TOCA UNA PARA PORTADA' : ''}:
              </Text>
              <View style={styles.contenedorFotoForm}>
                {formFotos.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.galeriaFormScroll}
                  >
                    {formFotos.map((foto, index) => (
                      <View
                        key={foto.id}
                        style={[
                          styles.itemFotoForm,
                          index === 0 && styles.itemFotoFormPortada,
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() => establecerComoPortada(index)}
                          activeOpacity={0.85}
                        >
                          <Image source={{ uri: foto.uri }} style={styles.thumbForm} resizeMode="cover" />
                        </TouchableOpacity>

                        {index === 0 && (
                          <View style={styles.etiquetaPortada}>
                            <Text style={styles.textoPortada}>PORTADA</Text>
                          </View>
                        )}

                        <TouchableOpacity
                          style={styles.btnQuitarFoto}
                          onPress={() => quitarFoto(foto.id)}
                          disabled={guardandoForm}
                        >
                          <Text style={styles.textoQuitarFoto}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                ) : (
                  <View style={styles.previewVacio}>
                    <Text style={styles.previewVacioTexto}>SIN FOTOS SELECCIONADAS</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.btnElegirFoto}
                  onPress={elegirFotosGaleria}
                  disabled={guardandoForm}
                >
                  <Text style={styles.btnElegirFotoTexto}>
                    {formFotos.length > 0
                      ? '🖼️ + AGREGAR MÁS FOTOS (GALERÍA / ARCHIVOS)'
                      : '🖼️ ELEGIR FOTOS (GALERÍA / ARCHIVOS)'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.labelForm}>NOMBRE DEL ACCESORIO / PIEZA:</Text>
              <TextInput
                style={styles.inputForm}
                placeholder="Ej: Parrilla Reforzada Bera SBR"
                placeholderTextColor="#64748B"
                value={formNombre}
                onChangeText={setFormNombre}
              />

              {/* SECCIÓN DE MÚLTIPLES CATEGORÍAS + GESTOR */}
              <View style={styles.headerCategoriaForm}>
                <Text style={styles.labelForm}>CATEGORÍAS (PUEDES ELEGIR VARIAS):</Text>
                <TouchableOpacity
                  style={styles.btnToggleGestion}
                  onPress={() => {
                    setGestionandoCategorias(!gestionandoCategorias);
                    setErrorCategoria(null);
                    setCategoriaEditando(null);
                  }}
                >
                  <Text style={styles.textoToggleGestion}>
                    {gestionandoCategorias ? '✓ LISTO' : '⚙ CREAR / EDITAR'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.categoriaBotones}>
                {categorias.map(cat => {
                  const activa = formCategorias.includes(cat.slug);
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.btnCatSelector, activa && styles.btnCatSelectorActivo]}
                      onPress={() => toggleCategoriaProducto(cat.slug)}
                    >
                      <Text style={[styles.textoCatSelector, activa && styles.textoCatSelectorActivo]}>
                        {activa ? `✓ ${cat.nombre.toUpperCase()}` : cat.nombre.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {gestionandoCategorias && (
                <View style={styles.panelGestionCategorias}>
                  <Text style={styles.tituloGestionCat}>NUEVA CATEGORÍA:</Text>
                  <View style={styles.filaNuevaCat}>
                    <TextInput
                      style={[styles.inputForm, { flex: 1 }]}
                      placeholder="Ej: Luces LED, Cascos..."
                      placeholderTextColor="#64748B"
                      value={nuevaCategoriaNombre}
                      onChangeText={t => {
                        setNuevaCategoriaNombre(t);
                        setErrorCategoria(null);
                      }}
                    />
                    <TouchableOpacity
                      style={styles.btnCrearCat}
                      onPress={manejarCrearCategoria}
                      disabled={procesandoCategoria}
                    >
                      <Text style={styles.btnCrearCatTexto}>+ CREAR</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.tituloGestionCat, { marginTop: 10 }]}>EDITAR O BORRAR EXISTENTES:</Text>
                  {categorias.map(cat => {
                    const editandoEsta = categoriaEditando?.id === cat.id;
                    return (
                      <View key={cat.id} style={styles.filaCatExistente}>
                        {editandoEsta ? (
                          <>
                            <TextInput
                              style={[styles.inputForm, { flex: 1, paddingVertical: 6 }]}
                              value={nombreEditandoCategoria}
                              onChangeText={setNombreEditandoCategoria}
                              autoFocus
                            />
                            <TouchableOpacity
                              style={styles.btnGuardarCat}
                              onPress={manejarRenombrarCategoria}
                              disabled={procesandoCategoria}
                            >
                              <Text style={styles.btnGuardarCatTexto}>OK</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.btnCancelarCat}
                              onPress={() => setCategoriaEditando(null)}
                            >
                              <Text style={styles.btnCancelarCatTexto}>✕</Text>
                            </TouchableOpacity>
                          </>
                        ) : (
                          <>
                            <Text style={styles.nombreCatExistente} numberOfLines={1}>
                              {cat.nombre}
                            </Text>
                            <TouchableOpacity
                              style={styles.btnMiniEditarCat}
                              onPress={() => {
                                setCategoriaEditando(cat);
                                setNombreEditandoCategoria(cat.nombre);
                                setErrorCategoria(null);
                              }}
                            >
                              <Text style={styles.textoMiniEditarCat}>✏️</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.btnMiniBorrarCat}
                              onPress={() => manejarEliminarCategoria(cat)}
                              disabled={procesandoCategoria}
                            >
                              <Text style={styles.textoMiniBorrarCat}>🗑</Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    );
                  })}

                  {errorCategoria && (
                    <View style={styles.cajaErrorForm}>
                      <Text style={styles.textoErrorForm}>⚠ {errorCategoria}</Text>
                    </View>
                  )}
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.labelForm}>PRECIO ($ USD):</Text>
                  <TextInput
                    style={styles.inputForm}
                    placeholder="45.00"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    value={formPrecio}
                    onChangeText={setFormPrecio}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.labelForm}>STOCK DISPONIBLE:</Text>
                  <TextInput
                    style={styles.inputForm}
                    placeholder="5"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    value={formStock}
                    onChangeText={setFormStock}
                  />
                </View>
              </View>

              <View style={styles.cajaSwitchInstalacion}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.labelSwitch}>¿DISPONIBLE PARA INSTALAR EN TALLER?</Text>
                  <Text style={styles.subLabelSwitch}>Permite al cliente incluir instalación</Text>
                </View>
                <Switch
                  value={formInstalacion}
                  onValueChange={setFormInstalacion}
                  trackColor={{ false: '#252F42', true: '#D95700' }}
                  thumbColor={formInstalacion ? '#FF6B00' : '#94A3B8'}
                />
              </View>

              {formInstalacion && (
                <>
                  <View style={styles.cajaSwitchInstalacion}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.labelSwitch}>¿INSTALACIÓN GRATIS?</Text>
                      <Text style={styles.subLabelSwitch}>Actívalo para mostrar INSTALACIÓN GRATIS ($0)</Text>
                    </View>
                    <Switch
                      value={formInstalacionGratis}
                      onValueChange={toggleInstalacionGratis}
                      trackColor={{ false: '#252F42', true: '#15803D' }}
                      thumbColor={formInstalacionGratis ? '#22C55E' : '#94A3B8'}
                    />
                  </View>

                  {!formInstalacionGratis && (
                    <View>
                      <Text style={styles.labelForm}>COSTO ADICIONAL DE INSTALACIÓN ($ USD):</Text>
                      <TextInput
                        style={styles.inputForm}
                        placeholder="10.00"
                        placeholderTextColor="#64748B"
                        keyboardType="numeric"
                        value={formPrecioInstalacion}
                        onChangeText={setFormPrecioInstalacion}
                      />
                    </View>
                  )}
                </>
              )}

              <View style={styles.cajaSwitchInstalacion}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.labelSwitch}>¿DELIVERY GRATIS?</Text>
                  <Text style={styles.subLabelSwitch}>Muestra la etiqueta DELIVERY GRATIS en tarjeta y ficha</Text>
                </View>
                <Switch
                  value={formDeliveryGratis}
                  onValueChange={setFormDeliveryGratis}
                  trackColor={{ false: '#252F42', true: '#15803D' }}
                  thumbColor={formDeliveryGratis ? '#22C55E' : '#94A3B8'}
                />
              </View>

              <Text style={styles.labelForm}>DESCRIPCIÓN Y COMPATIBILIDAD:</Text>
              <TextInput
                style={[styles.inputForm, { height: 70 }]}
                placeholder="Modelos compatibles, materiales..."
                placeholderTextColor="#64748B"
                multiline
                value={formDescripcion}
                onChangeText={setFormDescripcion}
              />

              {errorFormulario && (
                <View style={styles.cajaErrorForm}>
                  <Text style={styles.textoErrorForm}>⚠ {errorFormulario}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.btnGuardarForm, guardandoForm && styles.btnDeshabilitado]}
                onPress={guardarProducto}
                disabled={guardandoForm}
              >
                {guardandoForm ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.btnGuardarFormTexto}>SUBIENDO FOTOS Y GUARDANDO...</Text>
                  </View>
                ) : (
                  <Text style={styles.btnGuardarFormTexto}>GUARDAR EN INVENTARIO →</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#070A0F',
  },
  pantallaCentro: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#070A0F',
  },
  pantallaBloqueo: {
    flex: 1,
    backgroundColor: '#070A0F',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cajaLogin: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#0D1117',
    borderWidth: 2,
    borderColor: '#252F42',
    padding: 24,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ boxShadow: '6px 6px 0px #FF6B00' } as any) : {}),
  },
  candadoIcono: {
    fontSize: 32,
    marginBottom: 8,
  },
  loginTitulo: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  loginSubtitulo: {
    color: '#FF6B00',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 20,
    marginTop: 4,
  },
  contenedorInputClave: {
    width: '100%',
    position: 'relative',
    marginBottom: 12,
  },
  inputPin: {
    width: '100%',
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#252F42',
    color: '#FFFFFF',
    padding: 12,
    paddingRight: 45,
    fontSize: 16,
    textAlign: 'center',
    letterSpacing: 2,
    fontWeight: 'bold',
  },
  botonOjo: {
    position: 'absolute',
    right: 12,
    top: 12,
    padding: 4,
  },
  inputPinError: {
    borderColor: '#EF4444',
    backgroundColor: '#450A0A',
  },
  textoPinError: {
    color: '#FF6B6B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },
  botonDesbloquear: {
    width: '100%',
    backgroundColor: '#FF6B00',
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF8533',
  },
  botonDesbloquearTexto: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 1,
  },
  botonVolverPublico: {
    marginTop: 16,
    padding: 8,
  },
  textoVolverPublico: {
    color: '#94A3B8',
    fontSize: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0D1117',
    borderBottomWidth: 2,
    borderBottomColor: '#252F42',
  },
  topBarTitulo: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  topBarSub: {
    color: '#FF6B00',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  accionesTop: {
    flexDirection: 'row',
    gap: 8,
  },
  btnVerTienda: {
    backgroundColor: '#151D2A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#252F42',
  },
  btnVerTiendaTexto: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  btnCerrarSesion: {
    backgroundColor: '#262626',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  btnCerrarSesionTexto: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '800',
  },
  filaMetricas: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: '#0A0E14',
    borderBottomWidth: 1,
    borderBottomColor: '#1A2332',
  },
  tarjetaMetrica: {
    flex: 1,
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#252F42',
    paddingVertical: 10,
    alignItems: 'center',
  },
  tarjetaMetricaActiva: {
    borderColor: '#38BDF8',
  },
  tarjetaMetricaRoja: {
    backgroundColor: '#2A0808',
    borderColor: '#7F1D1D',
  },
  tarjetaMetricaRojaActiva: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  metricaValor: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  metricaValorRojo: {
    color: '#FF4444',
    fontSize: 18,
    fontWeight: '900',
  },
  metricaValorAgotado: {
    color: '#64748B',
    fontSize: 18,
    fontWeight: '900',
  },
  metricaEtiqueta: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '800',
    marginTop: 2,
  },
  metricaEtiquetaRoja: {
    color: '#FF6B6B',
    fontSize: 9,
    fontWeight: '900',
    marginTop: 2,
  },
  barraAcciones: {
    padding: 12,
    gap: 8,
  },
  buscadorTaller: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#252F42',
    color: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
  },
  btnNuevoProducto: {
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF8533',
  },
  btnNuevoProductoTexto: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  listaTaller: {
    paddingHorizontal: 12,
    paddingBottom: 30,
    gap: 12,
  },
  filaProducto: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#252F42',
    padding: 12,
    gap: 10,
  },
  filaProductoCritica: {
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  infoFila: {
    flexDirection: 'row',
    gap: 12,
  },
  miniatura: {
    width: 60,
    height: 60,
    backgroundColor: '#1E2638',
  },
  miniaturaVacia: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#252F42',
  },
  miniaturaVaciaTexto: {
    color: '#475569',
    fontSize: 10,
    fontWeight: '900',
  },
  textosFila: {
    flex: 1,
    justifyContent: 'center',
  },
  categoriaTag: {
    color: '#FF6B00',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  nombrePieza: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
  },
  precioPieza: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  seccionStockRapido: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#171E2B',
  },
  etiquetaStockTaller: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
  },
  controlesTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnStockTouch: {
    width: 38,
    height: 38,
    backgroundColor: '#171E2B',
    borderWidth: 1,
    borderColor: '#FF6B00',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDeshabilitado: {
    opacity: 0.35,
  },
  btnStockTouchTexto: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  cajaNumeroStock: {
    minWidth: 46,
    height: 38,
    backgroundColor: '#070A0F',
    borderWidth: 1,
    borderColor: '#252F42',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  cajaNumeroStockCritico: {
    backgroundColor: '#450A0A',
    borderColor: '#EF4444',
  },
  numeroStock: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  numeroStockCritico: {
    color: '#FF4444',
  },
  filaBotonesAccion: {
    flexDirection: 'row',
    gap: 8,
  },
  btnAccionEditar: {
    flex: 1,
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#252F42',
    paddingVertical: 8,
    alignItems: 'center',
  },
  btnAccionTexto: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
  },
  btnAccionBorrar: {
    width: 40,
    backgroundColor: '#2A0808',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnAccionBorrarTexto: {
    color: '#FF6B6B',
    fontWeight: 'bold',
  },
  filaConfirmarBorrar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2A0808',
    padding: 8,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  textoConfirmarBorrar: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
  },
  btnConfirmarSi: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  btnConfirmarSiTexto: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  btnConfirmarNo: {
    backgroundColor: '#151D2A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#252F42',
  },
  btnConfirmarNoTexto: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContenido: {
    backgroundColor: '#0D1117',
    borderWidth: 2,
    borderColor: '#FF6B00',
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#151D2A',
    borderBottomWidth: 1,
    borderBottomColor: '#252F42',
  },
  modalTitulo: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  modalForm: {
    padding: 16,
    gap: 8,
  },
  labelForm: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 4,
  },
  contenedorFotoForm: {
    gap: 8,
    marginBottom: 4,
  },
  galeriaFormScroll: {
    gap: 10,
    paddingVertical: 4,
  },
  itemFotoForm: {
    width: 104,
    height: 104,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#252F42',
    backgroundColor: '#070A0F',
  },
  itemFotoFormPortada: {
    borderWidth: 2,
    borderColor: '#FF6B00',
  },
  thumbForm: {
    width: '100%',
    height: '100%',
  },
  etiquetaPortada: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 107, 0, 0.9)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  textoPortada: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  btnQuitarFoto: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderWidth: 1,
    borderColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoQuitarFoto: {
    color: '#FF6B6B',
    fontSize: 11,
    fontWeight: '900',
  },
  previewVacio: {
    width: '100%',
    height: 100,
    backgroundColor: '#070A0F',
    borderWidth: 1,
    borderColor: '#252F42',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewVacioTexto: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  btnElegirFoto: {
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#FF6B00',
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnElegirFotoTexto: {
    color: '#FF8533',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  inputForm: {
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#252F42',
    color: '#FFFFFF',
    padding: 10,
    fontSize: 13,
  },
  headerCategoriaForm: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  btnToggleGestion: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  textoToggleGestion: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
  },
  categoriaBotones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  btnCatSelector: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#252F42',
  },
  btnCatSelectorActivo: {
    backgroundColor: '#FF6B00',
    borderColor: '#FF8533',
  },
  textoCatSelector: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
  },
  textoCatSelectorActivo: {
    color: '#FFFFFF',
  },
  panelGestionCategorias: {
    backgroundColor: '#0A0E14',
    borderWidth: 1,
    borderColor: '#38BDF8',
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  tituloGestionCat: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  filaNuevaCat: {
    flexDirection: 'row',
    gap: 8,
  },
  btnCrearCat: {
    backgroundColor: '#FF6B00',
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnCrearCatTexto: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  filaCatExistente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#151D2A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#252F42',
  },
  nombreCatExistente: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  btnMiniEditarCat: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#1E293B',
  },
  textoMiniEditarCat: {
    fontSize: 12,
  },
  btnMiniBorrarCat: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#450A0A',
  },
  textoMiniBorrarCat: {
    fontSize: 12,
    color: '#FCA5A5',
  },
  btnGuardarCat: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  btnGuardarCatTexto: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  btnCancelarCat: {
    backgroundColor: '#262626',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  btnCancelarCatTexto: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '900',
  },
  cajaSwitchInstalacion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#151D2A',
    borderWidth: 1,
    borderColor: '#252F42',
    padding: 12,
    marginTop: 6,
    gap: 10,
  },
  labelSwitch: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '800',
  },
  subLabelSwitch: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 2,
  },
  cajaErrorForm: {
    backgroundColor: '#450A0A',
    borderWidth: 1,
    borderColor: '#EF4444',
    padding: 10,
    marginTop: 6,
  },
  textoErrorForm: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
  },
  btnGuardarForm: {
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  btnGuardarFormTexto: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});