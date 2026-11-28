/**
 * Order and cart feature contracts.
 * WHY: These exact snake_case models keep order and cart screens aligned with the REST API.
 */

/**
 * Payload accepted for direct order edits.
 * WHY: Editing one order never infers values from the authenticated cart.
 * @returns Order edit request shape
 */
export interface OrderRequest {
  customer_id: number
  product_id: number
  quantity: number
}

/**
 * Payload accepted when an administrator changes an order status.
 * WHY: The status union prevents unsupported state transitions in the UI.
 * @returns Order status update shape
 */
export interface OrderStatusUpdateRequest {
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
}

/**
 * Customer fields embedded in an order response.
 * WHY: The detail and list views can identify the customer without a second request.
 * @returns Embedded order customer shape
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
 * Product image fields embedded in an ordered product.
 * WHY: The order contract mirrors the product API image model exactly.
 * @returns Ordered product image shape
 */
export interface OrderProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/**
 * Product fields embedded in an order response.
 * WHY: Order screens need the catalog snapshot while remaining typed to the API payload.
 * @returns Embedded order product shape
 */
export interface OrderProductResponse {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: OrderProductImageResponse[]
}

/**
 * Item row included in an order response.
 * WHY: Checkout can create several cart lines while detail screens preserve server subtotals.
 * @returns Order item shape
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
 * Flat order row returned by collection and detail endpoints.
 * WHY: The list contract is not grouped by customer and must preserve total_amount.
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

/**
 * Payload accepted when adding a product to the cart.
 * WHY: Cart creation keeps quantity and product identity as separate API fields.
 * @returns Cart item request shape
 */
export interface CartItemRequest {
  product_id: number
  quantity: number
}

/**
 * Payload accepted when changing a cart item quantity.
 * WHY: The update endpoint accepts only the quantity needed for a partial cart edit.
 * @returns Cart item update shape
 */
export interface CartItemUpdateRequest {
  quantity: number
}

/**
 * Item row returned by authenticated cart endpoints.
 * WHY: Screens show server-computed cart subtotals without recomputing them.
 * @returns Cart item response shape
 */
export interface CartItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/**
 * Authenticated user's current cart and server-computed preview total.
 * WHY: The cart total is an estimate until checkout returns total_amount.
 * @returns Cart response shape
 */
export interface CartResponse {
  id: number
  items: CartItemResponse[]
  total: number
}
