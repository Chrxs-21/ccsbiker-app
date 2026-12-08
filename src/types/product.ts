// src/types/product.ts

/**
 * Categoría dinámica almacenada en Supabase
 */
export interface Categoria {
  id: string;
  slug: string;
  nombre: string;
  created_at?: string;
}

/**
 * Permite cualquier nombre/slug de categoría creada desde el taller
 */
export type CategoriaProducto = string;

/**
 * Modelo de datos de un Producto o Accesorio en el inventario
 */
export interface Producto {
  id: string;                       // Identificador único (UUID de Supabase)
  nombre: string;                   // Ej: "Parrilla Reforzada Keeway RKF"
  descripcion: string;              // Compatibilidad y detalles técnicos
  categoria: CategoriaProducto;     // Categoría principal (compatibilidad)
  categorias?: CategoriaProducto[]; // Lista completa de categorías del producto
  precio: number;                   // Precio base del repuesto en USD
  precio_instalacion?: number;      // Costo adicional si desea instalación (0 = gratis)
  stock: number;                    // Cantidad disponible en taller
  incluye_instalacion?: boolean;    // Si esta pieza admite servicio de instalación
  delivery_gratis?: boolean;        // Si el producto incluye delivery gratis
  imagen_url: string;               // Foto principal de portada
  imagenes?: string[];              // Galería completa de fotos del producto
  created_at?: string;              // Marca de tiempo de registro
}

/**
 * Filtro de estado para la vista pública del catálogo
 */
export type FiltroCategoria = 'todas' | CategoriaProducto;