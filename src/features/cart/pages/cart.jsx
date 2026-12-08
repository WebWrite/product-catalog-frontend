import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import CartItem from "../../../shared/components/cartCard";
import CustomTag from "../../../shared/components/customTag";
import { BsPatchCheck } from "react-icons/bs";
import { money } from "../../../shared/utils/currency";
import {
  MdOutlineEco,
  MdOutlineKeyboardReturn,
  MdVerifiedUser,
} from "react-icons/md";
import { CiLock } from "react-icons/ci";
import CustomButton from "../../../shared/components/customButton";
import { FaArrowLeftLong } from "react-icons/fa6";
import { AiOutlineShoppingCart } from "react-icons/ai";
import { useDispatch, useSelector } from "react-redux";
import {
  useCartQuery,
  useDeleteCart,
  useDeleteItem,
  useEditItem,
  useCheckProductAvailability,
  useCartProducts,
  useGuestCartProducts,
} from "../hooks/useCart";
import Loader from "../../../shared/components/loader";
import { Button, Empty, notification, Popconfirm } from "antd";
import {
  clearCart,
  removeItem,
  updateItem,
} from "../../../app/store/cart/cart";
import { Link, Navigate, useNavigate } from "react-router-dom";

function CartPage() {
  const assurance = [
    {
      icon: <MdVerifiedUser />,
      bold: "100% Aura Escrow:",
      text: "Artisan disbursements released only post-delivery inspection.",
    },
    {
      icon: <MdOutlineKeyboardReturn />,
      bold: "30-Day Frictionless Return:",
      text: "Full refunds with pre-printed return dockets.",
    },
    {
      icon: <MdOutlineEco />,
      bold: "Carbon Neutral Transport:",
      text: "High-efficiency insured transit fully offset.",
    },
  ];
  let dispatch = useDispatch();
  const role = useSelector((state) => state.user?.role);

  const isLoggedIn = useSelector((state) => !!state.user?.email);
  const guestItems = useSelector((state) => state.cart.items);
  const editItem = useEditItem();
  const deleteItem = useDeleteItem();
  const deleteCart = useDeleteCart();
  const checkProductAvailability = useCheckProductAvailability();
  const navigate = useNavigate();

  const { data, isLoading, isError } = useCartQuery();
  const cartProductIds = isLoggedIn
    ? [
        ...new Set(
          (data?.cart?.items ?? [])
            .map((item) => item.productId?._id ?? item.productId)
            .filter(Boolean),
        ),
      ].sort()
    : [];
  const {
    data: cartProducts = [],
    isLoading: areCartProductsLoading,
    isError: areCartProductsError,
  } = useCartProducts(cartProductIds, isLoggedIn);
  const {
    data: guestProducts = [],
    isLoading: areGuestProductsLoading,
    isError: areGuestProductsError,
  } = useGuestCartProducts();

  useEffect(() => {
    if (isLoggedIn && isError) {
      notification.error({
        description: "Something went wrong",
        pauseOnHover: true,
        showProgress: true,
        placement: "bottomRight",
      });
    }
  }, [isError, isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn && areGuestProductsError) {
      notification.error({
        description: "Unable to load cart products",
        pauseOnHover: true,
        showProgress: true,
        placement: "bottomRight",
      });
    }
  }, [areGuestProductsError, isLoggedIn]);

  useEffect(() => {
    if (isLoggedIn && areCartProductsError) {
      notification.error({
        description: "Unable to check product stock",
        pauseOnHover: true,
        showProgress: true,
        placement: "bottomRight",
      });
    }
  }, [areCartProductsError, isLoggedIn]);

  const isBlockedRole = role === "admin" || role === "seller";
  if (isBlockedRole)
    return (
      <Navigate
        to={`${role == "seller" ? "/seller/dashboard" : "/admin/dashboard"}`}
        replace
      />
    );

  if (isLoggedIn && isLoading) return <Loader />;
  if (isLoggedIn && areCartProductsLoading) return <Loader />;
  if (!isLoggedIn && areGuestProductsLoading) return <Loader />;

  const cartProductsById = new Map(
    cartProducts.map((product) => [product?._id, product]),
  );
  const guestProductsById = new Map(
    guestProducts.map((product) => [product?._id, product]),
  );

  const items = isLoggedIn
    ? (data?.cart?.items ?? []).map((i) => {
        const productId = i.productId?._id ?? i.productId;
        const product = cartProductsById.get(productId) ??
          (typeof i.productId === "object" ? i.productId : {});
        const stock = Number(product.stock ?? 0);

        return {
          id: i._id,
          productId,
          name: product.name,
          unitPrice: product.price ?? 0,
          sellerName:
            product.seller?.storeName ||
            product.seller?.name ||
            product.sellerId?.name ||
            "Unknown Seller",
          size: i.size ?? null,
          quantity: Number(i.quantity ?? 0),
          stock,
          inStock: stock > 0,
          image: product.image?.url,
        };
      })
    : guestItems.flatMap((i) => {
        const product = guestProductsById.get(i.productId);

        if (!product) return [];

        return [
          {
            id: `${i.productId}-${i.size ?? "default"}`,
            productId: i.productId,
            name: product.name,
            unitPrice: product.price ?? 0,
            sellerName:
              product.seller?.storeName ||
              product.sellerId?.name ||
              "Unknown Seller",
            size: i.size ?? null,
            quantity: Number(i.quantity ?? 0),
            stock: Number(product.stock ?? 0),
            inStock: Number(product.stock ?? 0) > 0,
            image: product.image?.url,
          },
        ];
      });

  const unitCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const productQuantities = items.reduce((quantities, item) => {
    quantities.set(
      item.productId,
      (quantities.get(item.productId) ?? 0) + item.quantity,
    );
    return quantities;
  }, new Map());

  const handleEditItem = (itemId, quantity) => {
    const item = items.find((cartItem) => cartItem.id === itemId);

    if (!item) return;

    const currentProductQuantity =
      productQuantities.get(item.productId) ?? 0;
    const requestedProductQuantity = currentProductQuantity + quantity;

    if (
      quantity > 0 &&
      requestedProductQuantity > item.stock
    ) {
      const remainingAvailable = Math.max(
        0,
        item.stock - currentProductQuantity,
      );
      notification.error({
        title: "Insufficient stock",
        description: `Only ${remainingAvailable} more ${remainingAvailable === 1 ? "item is" : "items are"} available for ${item.name}.`,
        placement: "bottomRight",
      });
      return;
    }

    if (item.quantity + quantity < 1) return;

    if (isLoggedIn) {
      editItem.mutate({ item: item.id, quantity });
    } else {
      dispatch(
        updateItem({
          productId: item.productId,
          size: item.size ?? null,
          quantity,
        }),
      );
    }
  };

  const handleRemoveItem = (itemId) => {
    const item = items.find((cartItem) => cartItem.id === itemId);

    if (!item) return;

    if (isLoggedIn) {
      deleteItem.mutate({ item: item.id });
    } else {
      dispatch(
        removeItem({
          productId: item.productId,
          size: item.size ?? null,
        }),
      );
    }
  };

  const handleDeleteAll = () => {
    if (isLoggedIn) deleteCart.mutate();
    else dispatch(clearCart());
  };

  const handleCheckout = async () => {
    if (!items.length) {
      notification.warning({
        title: "Cart is empty",
        description: "Add some items before checking out.",
        placement: "bottomRight",
        pauseOnHover: true,
        showProgress: true,
      });
      return;
    }

    if (!isLoggedIn) {
      notification.warning({
        description: "Please log in or register to proceed to checkout.",
        placement: "bottomRight",
      });
      navigate("/auth/register");
      return;
    }

    const productIds = [...new Set(items.map((item) => item.productId))];

    try {
      const products =
        await checkProductAvailability.mutateAsync(productIds);
      const productsById = new Map(
        products.map((product) => [product._id, product]),
      );
      const quantityByProductId = items.reduce((quantities, item) => {
        quantities.set(
          item.productId,
          (quantities.get(item.productId) ?? 0) + item.quantity,
        );
        return quantities;
      }, new Map());

      const unavailableItems = [...quantityByProductId].flatMap(
        ([productId, quantity]) => {
          const product = productsById.get(productId);
          const cartItem = items.find((item) => item.productId === productId);
          if (!product) {
            return [
              `${cartItem?.name ?? "Product"}: availability could not be verified`,
            ];
          }

          const stock = Number(product.stock);
          const reservedStock = Number(product.reservedStock);
          if (
            product.stock == null ||
            product.reservedStock == null ||
            !Number.isFinite(stock) ||
            !Number.isFinite(reservedStock)
          ) {
            return [
              `${product.name ?? cartItem?.name ?? "Product"}: availability could not be verified`,
            ];
          }

          const availableStock = Math.max(0, stock - reservedStock);

          return quantity > availableStock
            ? [
                availableStock > 0
                  ? `${product.name}: only ${availableStock} available (${quantity} requested)`
                  : `${product.name} is out of stock`,
              ]
            : [];
        },
      );

      if (unavailableItems.length > 0) {
        notification.error({
          title: "Insufficient stock",
          description: unavailableItems.join(". "),
          placement: "bottomRight",
        });
        return;
      }

      navigate("/orders/new");
    } catch (error) {
      notification.error({
        title: "Could not check product availability",
        description:
          error?.response?.data?.message ??
          error?.message ??
          "Please try again.",
        placement: "bottomRight",
      });
    }
  };
  return (
    <div className="font-sans min-h-screen p-3 sm:p-4 md:p-6 max-w-7xl mx-auto">
      <Helmet>
        <title>Your Cart | Aura Store</title>
        <meta
          name="description"
          content="Review your Aura Store cart and proceed to checkout."
        />
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-2 mb-4 mt-2 sm:mt-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl text-black font-semibold">
              Shopping Bag
            </h2>
            <CustomTag
              text={`${unitCount} ${unitCount === 1 ? "item" : "items"}`}
              color={"#EAEDFF"}
              className={"rounded-xl!"}
            />
          </div>
          <p className="theme-muted text-sm sm:text-base">
            Curated goods directly sourced from verified independent workshops
          </p>
        </div>
        <div className="self-start sm:self-auto">
          <CustomTag
            text={"Verified Seller"}
            icon={<BsPatchCheck />}
            color="#EAEDFF"
          />
        </div>
      </div>

      <div className="flex flex-col lg:flex-row w-full gap-4 lg:gap-5">
        <section className="space-y-4 w-full min-w-0 lg:flex-1">
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl p-4">
              <Empty className="my-8" />
            </div>
          ) : (
            items.map((item) => (
              <CartItem
                id={item.id}
                image={item.image}
                key={item.id}
                quantity={item.quantity}
                sellerName={item.sellerName}
                inStock={item.inStock}
                stock={item.stock}
                productQuantity={productQuantities.get(item.productId)}
                unitPrice={item.unitPrice}
                variant={item.size || "Default"}
                note={" "}
                name={item.name}
                onQuantityChange={handleEditItem}
                onRemove={handleRemoveItem}
              />
            ))
          )}

          <div className="bg-white rounded-xl p-3 sm:p-4 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Link to={"/shop"}>
              <CustomButton
                className={
                  "text-sm! font-semibold! gap-2! text-indigo-800! hover:text-indigo-900! "
                }
                text={"Continue Shopping"}
                icon={<FaArrowLeftLong />}
                type={"link"}
              />
            </Link>

            <Popconfirm
              title="Clear all cart"
              description="Are you sure to clear all cart ?"
              onConfirm={handleDeleteAll}
              okText="Yes"
              cancelText="No"
            >
              <Button
                className={
                  " text-gray-600! hover:text-gray-700! text-xs! font-medium! gap-2! "
                }
                icon={<AiOutlineShoppingCart />}
                type={"link"}
              >
                Clear All Items
              </Button>
            </Popconfirm>
          </div>
        </section>

        <section className="rounded-xl bg-white p-4 sm:p-5 w-full lg:w-96 xl:w-md lg:shrink-0 self-start lg:sticky lg:top-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg sm:text-xl text-black font-semibold">
              Order Summary
            </h2>
            <CustomTag
              text={`${unitCount} ${unitCount === 1 ? "unit" : "units"}`}
              color={"#EAEDFF"}
              className={"rounded-2xl!"}
            />
          </div>

          <div className="flex justify-between items-center gap-2 text-xs mt-6 sm:mt-8">
            <h6 className="theme-muted">Items SubTotal</h6>
            <p className="text-black">{money(subtotal)}</p>
          </div>

          <div className="flex justify-between items-center gap-2 text-xs mt-3">
            <h6 className="theme-muted">Shipping</h6>
            <p className="text-xs">
              <span className="line-through">{money(20)}</span>
              <span className="uppercase text-indigo-800 font-semibold ml-2">
                Free
              </span>
            </p>
          </div>

          <div className="flex justify-between items-center gap-2 text-xs mt-3">
            <h6 className="theme-muted">Tax & Customs duties</h6>
            <p className="text-black text-right">Calculated at checkout</p>
          </div>

          <hr className="mt-5 text-gray-300" />

          <div className="flex justify-between items-center gap-2 mb-4 mt-3">
            <h6 className="text-black text-lg sm:text-xl font-bold">Total</h6>
            <p className="text-2xl sm:text-3xl font-semibold text-indigo-800">
              {money(subtotal)}
            </p>
          </div>

          <CustomButton
            onClick={handleCheckout}
            loading={checkProductAvailability.isPending}
            disabled={checkProductAvailability.isPending}
            className="w-full! py-5! text-xs! sm:text-sm! bg-indigo-700! text-white! rounded-lg! hover:bg-indigo-800!"
            variant="solid"
            icon={<CiLock className="size-4" />}
            text={
              checkProductAvailability.isPending
                ? "Checking availability..."
                : `Proceed to checkout - ${money(subtotal)}`
            }
          />

          <div className="mt-5 flex flex-col gap-3">
            {assurance.map((a) => (
              <div
                key={a.bold}
                className="flex gap-2.5 text-[11px] leading-snug text-slate-600"
              >
                <span className="mt-0.5 shrink-0 text-sm text-indigo-700">
                  {a.icon}
                </span>
                <p className="m-0">
                  <span className="font-bold text-slate-900">{a.bold}</span>{" "}
                  {a.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default CartPage;
