// src/services/productsService.ts
import { supabase } from './supabase';
import { Producto, FiltroCategoria } from '../types/product';

/**
 * Obtiene el listado de productos desde Supabase
 * Permite filtrar por categoría o traer todo el catálogo
 */
export async function obtenerProductos(categoria: FiltroCategoria = 'todas'): Promise<Producto[]> {
  try {
    let query = supabase
      .from('productos')
      .select('*')
      .order('created_at', { ascending: false });

    if (categoria !== 'todas') {
      query = query.eq('categoria', categoria);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error al obtener productos de Supabase:', error.message);
      throw error;
    }

    return (data as Producto[]) || [];
  } catch (error) {
    console.error('Fallo en servicio obtenerProductos:', error);
    throw error;
  }
}

/**
 * Sube una imagen local (desde galería del teléfono o archivos de PC)
 * al bucket público 'productos' en Supabase Storage y retorna su URL pública
 */
export async function subirImagenProducto(uri: string, mimeType?: string | null): Promise<string> {
  try {
    // 1. Leemos el archivo local y lo convertimos en ArrayBuffer compatible con Web y Móvil
    const respuesta = await fetch(uri);
    const arrayBuffer = await respuesta.arrayBuffer();

    // 2. Determinamos la extensión y tipo de contenido real de la imagen
    const tipoContenido = mimeType || 'image/jpeg';
    const extensionBruta = tipoContenido.split('/')[1] || 'jpg';
    const extension = extensionBruta === 'jpeg' ? 'jpg' : extensionBruta.split('+')[0];

    // 3. Generamos un nombre único para no sobrescribir otras fotos
    const nombreArchivo = `pieza-${Date.now()}-${Math.floor(Math.random() * 1000)}.${extension}`;

    // 4. Subimos al bucket 'productos'
    const { error: errorSubida } = await supabase.storage
      .from('productos')
      .upload(nombreArchivo, arrayBuffer, {
        contentType: tipoContenido,
        upsert: false,
      });

    if (errorSubida) {
      console.error('Error al subir imagen a Storage:', errorSubida.message);
      throw errorSubida;
    }

    // 5. Obtenemos la URL pública para guardarla en la tabla de productos
    const { data } = supabase.storage
      .from('productos')
      .getPublicUrl(nombreArchivo);

    return data.publicUrl;
  } catch (error) {
    console.error('Fallo en servicio subirImagenProducto:', error);
    throw error;
  }
}

/**
 * Actualiza el stock de un producto específico (+1 / -1)
 */
export async function actualizarStock(id: string, nuevoStock: number): Promise<Producto> {
  try {
    const stockSeguro = Math.max(0, nuevoStock);

    const { data, error } = await supabase
      .from('productos')
      .update({ stock: stockSeguro })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar stock:', error.message);
      throw error;
    }

    return data as Producto;
  } catch (error) {
    console.error('Fallo en servicio actualizarStock:', error);
    throw error;
  }
}

/**
 * Incrementa rápidamente el stock en 1 unidad
 */
export async function incrementarStock(id: string, stockActual: number): Promise<Producto> {
  return actualizarStock(id, stockActual + 1);
}

/**
 * Decrementa rápidamente el stock en 1 unidad (mínimo 0)
 */
export async function decrementarStock(id: string, stockActual: number): Promise<Producto> {
  return actualizarStock(id, stockActual - 1);
}

/**
 * Agrega un nuevo producto o accesorio al catálogo
 */
export async function crearProducto(
  producto: Omit<Producto, 'id' | 'created_at'>
): Promise<Producto> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .insert([producto])
      .select()
      .single();

    if (error) {
      console.error('Error al insertar producto:', error.message);
      throw error;
    }

    return data as Producto;
  } catch (error) {
    console.error('Fallo en servicio crearProducto:', error);
    throw error;
  }
}

/**
 * Actualiza los datos completos de un producto existente (nombre, precio, foto, stock, etc.)
 */
export async function actualizarProducto(
  id: string,
  cambios: Partial<Omit<Producto, 'id' | 'created_at'>>
): Promise<Producto> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .update(cambios)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar producto:', error.message);
      throw error;
    }

    return data as Producto;
  } catch (error) {
    console.error('Fallo en servicio actualizarProducto:', error);
    throw error;
  }
}

/**
 * Elimina un producto por su ID
 */
export async function eliminarProducto(id: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('productos')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error al eliminar producto:', error.message);
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Fallo en servicio eliminarProducto:', error);
    throw error;
  }
}