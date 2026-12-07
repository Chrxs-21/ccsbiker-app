// src/services/categoriesService.ts
import { supabase } from './supabase';
import { Categoria } from '../types/product';

/**
 * Obtiene todas las categorías ordenadas desde la más antigua a la más reciente
 */
export async function obtenerCategorias(): Promise<Categoria[]> {
  try {
    const { data, error } = await supabase
      .from('categorias')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error al obtener categorías:', error.message);
      throw error;
    }

    return (data as Categoria[]) || [];
  } catch (error) {
    console.error('Fallo en obtenerCategorias:', error);
    throw error;
  }
}

/**
 * Crea una nueva categoría en Supabase
 */
export async function crearCategoria(nombre: string): Promise<Categoria> {
  const nombreLimpio = nombre.trim();
  const slug = nombreLimpio.toLowerCase();

  if (!nombreLimpio) {
    throw new Error('El nombre de la categoría no puede estar vacío.');
  }

  const { data, error } = await supabase
    .from('categorias')
    .insert([{ nombre: nombreLimpio, slug }])
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Ya existe una categoría con ese nombre.');
    }
    throw error;
  }

  return data as Categoria;
}

/**
 * Renombra una categoría existente y actualiza los productos asociados
 */
export async function actualizarCategoria(
  id: string,
  viejoSlug: string,
  nuevoNombre: string
): Promise<Categoria> {
  const nombreLimpio = nuevoNombre.trim();
  const nuevoSlug = nombreLimpio.toLowerCase();

  if (!nombreLimpio) {
    throw new Error('El nombre de la categoría no puede estar vacío.');
  }

  // 1. Actualizamos la categoría en la tabla categorias
  const { data, error } = await supabase
    .from('categorias')
    .update({ nombre: nombreLimpio, slug: nuevoSlug })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Ya existe otra categoría con ese nombre.');
    }
    throw error;
  }

  // 2. Sincronizamos los productos que usaban el nombre anterior
  if (viejoSlug !== nuevoSlug) {
    const { error: errorProductos } = await supabase
      .from('productos')
      .update({ categoria: nuevoSlug })
      .eq('categoria', viejoSlug);

    if (errorProductos) {
      console.error('Error al migrar productos a nueva categoría:', errorProductos.message);
      throw errorProductos;
    }
  }

  return data as Categoria;
}

/**
 * Elimina una categoría (protege si aún tiene productos asignados)
 */
export async function eliminarCategoria(id: string, slug: string): Promise<boolean> {
  // 1. Verificamos que no haya productos usando esta categoría
  const { count, error: errorConteo } = await supabase
    .from('productos')
    .select('id', { count: 'exact', head: true })
    .eq('categoria', slug);

  if (errorConteo) {
    throw errorConteo;
  }

  if (count && count > 0) {
    throw new Error(
      `No puedes borrarla porque hay ${count} producto(s) en esta categoría. Cámbiales la categoría primero.`
    );
  }

  // 2. Eliminamos la categoría si está vacía
  const { error } = await supabase
    .from('categorias')
    .delete()
    .eq('id', id);

  if (error) {
    throw error;
  }

  return true;
}