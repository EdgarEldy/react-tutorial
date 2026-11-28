/**
 * Customer feature contracts mirror the API payloads without translation.
 * WHY: Shared types keep service responses and customer screens aligned with the documented snake_case JSON.
 */

/**
 * Payload accepted when creating or updating a customer.
 * WHY: The form and mutations reuse one contract for both write operations.
 * @returns Customer request shape
 */
export interface CustomerRequest {
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
}

/**
 * One product line associated with a customer's order.
 * WHY: The detail view preserves the order_id so repeated products remain separate order lines.
 * @returns Ordered product response shape
 */
export interface OrderedProductResponse {
  order_id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  total: number
}

/**
 * Customer payload returned by customer collection and detail endpoints.
 * WHY: Detail responses include the customer's ordered product lines and lifetime total.
 * @returns Customer response shape
 */
export interface CustomerResponse {
  id: number
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
  products: OrderedProductResponse[]
  total: number
}

/**
 * Customer identity embedded in an order response.
 * WHY: Paginated customer orders expose the same customer fields documented by the API.
 * @returns Embedded customer response shape
 */
export interface OrderCustomerResponse {
  id: number
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
}

/**
 * Product shape embedded in an order response.
 * WHY: Order history needs the ordered product and its catalog fields.
 * @returns Embedded product response shape
 */
export interface OrderProductResponse {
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
 * Product image metadata embedded in an ordered product.
 * WHY: The order contract includes product images exactly as the shared product model defines them.
 * @returns Product image response shape
 */
export interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/**
 * Item details included in an order response.
 * WHY: Paginated order history can render quantities and server-computed subtotals.
 * @returns Order item response shape
 */
export interface OrderItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/**
 * Paginated order row returned for a customer's order history.
 * WHY: The detail page uses this separate endpoint instead of reconstructing orders from embedded product lines.
 * @returns Order response shape
 */
export interface OrderResponse {
  id: number
  order_number: string
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  customer: OrderCustomerResponse
  product: OrderProductResponse
  quantity: number
  total_amount: number
  items: OrderItemResponse[]
}
