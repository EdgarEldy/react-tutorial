/**
 * Product API types.
 * WHY: Keeping the product models snake_case and response-only fields exact prevents contract drift.
 */

/**
 * Image metadata returned for a product.
 * WHY: Product detail screens use the API image fields without remapping transport data.
 */
export interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/**
 * Payload accepted when creating or updating a product.
 * WHY: Shared request typing keeps create and edit mutations aligned with the backend contract.
 */
export interface ProductRequest {
  category_id: number
  product_name: string
  unit_price: number
  description?: string
}

/**
 * Product payload returned by list and detail endpoints.
 * WHY: List and detail views consume the same exact API shape across public reads.
 */
export interface ProductResponse {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: ProductImageResponse[]
}

/**
 * Optional public product collection filters.
 * WHY: A named filter type makes falsy-param handling explicit in the service boundary.
 */
export interface ProductFilterParams {
  page: number
  size: number
  sort?: string
  categoryId?: number
  productName?: string
  minPrice?: number
  maxPrice?: number
}
