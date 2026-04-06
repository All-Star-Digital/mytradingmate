
## Funnel Map Flow Builder — Implementation Plan

### Phase 1: Database Schema
Create tables for the funnel flow system:

1. **`funnel_flow_nodes`** — Each node in the flow canvas (landing page, checkout, upsell, downsell, OTO, thank you page)
   - `funnel_id`, `node_type` (landing|checkout|upsell|downsell|oto|thankyou), `title`, `position_x`, `position_y`, `config` (JSON — product details, price, media URLs, descriptions)

2. **`funnel_flow_edges`** — Connections between nodes (accept/decline paths)
   - `funnel_id`, `source_node_id`, `target_node_id`, `edge_type` (accept|decline|default)

3. **`funnel_products`** — Product catalog for use in funnels
   - `name`, `description`, `price`, `currency`, `product_type` (subscription|digital|bundle|oto), `image_urls` (JSON array), `video_url`, `is_active`

4. **`funnel_orders`** — Track purchases through funnels
   - `funnel_id`, `customer_email`, `paypal_customer_id`, `total_amount`, `status`, `items` (JSON)

### Phase 2: Drag-and-Drop Canvas Component
- **`FunnelFlowCanvas.tsx`** — Visual node-based editor
  - Drag nodes onto canvas, position freely
  - Connect nodes with edges (accept/decline paths shown as green/red lines)
  - Node types: Landing Page → Checkout → Upsell/Downsell/OTO → Thank You
  - Each node shows a mini-preview card with title, product image, price
  - Click node to open detail editor (product picker, media, pricing)

### Phase 3: Node Detail Editor
- **`FunnelNodeEditor.tsx`** — Edit individual node content
  - Product selector (from funnel_products catalog)
  - Image gallery upload (multiple product images)
  - Video embed URL
  - Price configuration (one-time or recurring)
  - OTO timer/urgency settings
  - CTA button text and styling

### Phase 4: Product Manager
- **`FunnelProductManager.tsx`** — CRUD for funnel products
  - Add products with images, videos, pricing
  - Product types: subscription tier, digital product, bundle, OTO
  - Image upload to storage bucket

### Phase 5: 1-Click Upsell Logic
- PayPal integration for stored payment methods
- When customer completes initial checkout, subsequent upsells/downsells use stored PayPal billing agreement — no re-entry of details
- Accept → next upsell node; Decline → downsell node or skip to thank you

### Key Features:
- ✅ Visual drag-and-drop flow canvas
- ✅ Custom checkout pages with PayPal
- ✅ 1-click upsells & downsells (no re-entry)
- ✅ One Time Offer (OTO) support
- ✅ Product images and video embeds
- ✅ Accept/decline branching paths
- ✅ Product catalog management
