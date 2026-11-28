/**
 * Request payload for creating or updating a category.
 * WHY: The payload mirrors the category_name field accepted by the API.
 * @returns Category request type
 */
export interface CategoryRequest {
  category_name: string
}

/**
 * Image metadata embedded in a product response.
 * WHY: Category detail views expose nested product images from the API contract.
 * @returns Product image response type
 */
export interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/**
 * Product shape embedded in category detail responses.
 * WHY: Category detail pages can render the exact nested products returned by the backend.
 * @returns Product response type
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
 * Category payload returned by list and detail category endpoints.
 * WHY: Keeping snake_case fields exact prevents an undocumented mapping layer.
 * @returns Category response type
 */
export interface CategoryResponse {
  id: number
  category_name: string
  created_at: string
  updated_at: string
  products: ProductResponse[]
}
