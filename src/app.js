import { createStore } from "./db/store.js";
import { IdempotencyStore } from "./common/idempotency.js";
import { config } from "./config.js";
import { createAuthService } from "./auth/auth-service.js";
import { createProfileService } from "./users/profile-service.js";
import { createGenreService } from "./genres/genre-service.js";
import { createAssetService } from "./assets/asset-service.js";
import { createReviewService, createMockRea } from "./review/review-service.js";
import { createCatalogService } from "./catalog/catalog-service.js";
import { createOrderService } from "./orders/order-service.js";
import { createPaymentService } from "./payments/payment-service.js";
import { createDownloadService } from "./purchases/download-service.js";
import { createProductReviewService } from "./reviews/product-review-service.js";
import { createSalesService } from "./sales/sales-service.js";
import { createAdminService } from "./admin/admin-service.js";
import { createCart } from "./ui/cart.js";
// アプリ合成ルート（1機能1ファイルの各サービスを配線）
export function createApp(overrides={}){
  const store=createStore(); store.feeRateSnapshot=config.platformFeeRate;
  const idem=new IdempotencyStore();
  const auth=createAuthService(store);
  const profiles=createProfileService(store,auth);
  const genres=createGenreService(store,auth);
  const assets=createAssetService(store,auth,genres);
  const rea=overrides.rea ?? createMockRea();
  const reviews=createReviewService(store,auth,assets,rea);
  const catalog=createCatalogService(store,assets);
  const orders=createOrderService(store,auth,assets,idem);
  const payments=createPaymentService(store,orders);
  const downloads=createDownloadService(store,auth);
  const productReviews=createProductReviewService(store,auth);
  const sales=createSalesService(store,auth);
  const admin=createAdminService(store,auth,assets,genres,reviews);
  const cart=()=>createCart(catalog,assets,store);
  return { store, config, auth, profiles, genres, assets, reviews, catalog, orders, payments, downloads, productReviews, sales, admin, cart, rea };
}
