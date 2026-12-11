import React, { useEffect, useMemo, useRef, useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, sendEmailVerification, sendPasswordResetEmail, reload, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { ArrowLeft, LogOut, ShieldCheck, UserRound, Users, KeyRound, Menu, X, ChevronRight } from "lucide-react";
import { auth, db } from "./firebase.js";
import { uploadFileToGoogleDrive, uploadPaymentEvidenceToCompanyDrive, clearGoogleDriveConfigCache } from "./googleDrive.js";
import { useAuth } from "./AuthProvider.jsx";
import InstituteWorkspace from "./InstituteWorkspace.jsx";
import AppointmentCalendar from "./AppointmentCalendar.jsx";
import MeasurementGuide from "./MeasurementGuide.jsx";
import AIMeasurementAssistant from "./AIMeasurementAssistant.jsx";
import WebsiteMediaManager from "./WebsiteMedia.jsx";
import PrivacyRequestCenter from "./PrivacyRequestCenter.jsx";
import FabricCatalogue from "./FabricCatalogue.jsx";
import CustomerBenefits from "./CustomerBenefits.jsx";
import ReferralProgramme from "./ReferralProgramme.jsx";
import CorporateOrderRequests from "./CorporateOrderRequests.jsx";
import AuditLogViewer from "./AuditLogViewer.jsx";
import FAQManager from "./FAQManager.jsx";
import RefundManagement from "./RefundManagement.jsx";
import { recordAuditEvent } from "./auditLog.js";
import SystemControlCentre from "./SystemControlCentre.jsx";
import OperationsInsights from "./OperationsInsights.jsx";
import QRCodeKit from "./QRCodeKit.jsx";
import MaterialsInventory from "./MaterialsInventory.jsx";
import PosShifts from "./PosShifts.jsx";
import BackupStatus from "./BackupStatus.jsx";
import ProductionDashboard from "./ProductionDashboard.jsx";
import StaffRecords from "./StaffRecords.jsx";
import DeliveryRecords from "./DeliveryRecords.jsx";
import BusinessReports from "./BusinessReports.jsx";
import MeasurementHistory from "./MeasurementHistory.jsx";
import ProductionTasks from "./ProductionTasks.jsx";
import BusinessSettings from "./BusinessSettings.jsx";
import useBusinessConfig from "./useBusinessConfig.js";
import { buildRevision } from "./measurementHistory.js";
import QualityControl from "./QualityControl.jsx";
import SupportConversation from "./SupportConversation.jsx";
import ProductDetailModal from "./ProductDetailModal.jsx";
import CatalogueControls from "./CatalogueControls.jsx";
import { DEFAULT_CATALOGUE_FILTERS, filterProducts, sortProducts, relatedProducts, findProductByCode } from "./catalogue.js";
import PosScanInput from "./PosScanInput.jsx";
import { PRODUCTION_STAGES, QC_GATED_STATUSES } from "./orderStages.js";
import { AVAILABILITY, isPublic, planCatalogueSync, toPublicProduct } from "./publicProduct.js";
import { withBase } from "./baseUrl.js";
import { printQuotationDocument, printOrderInvoiceDocument, printPosReceiptDocument, printHtmlDocument, escapeHtml } from "./printDoc.js";
import { loadCart, saveCart, addItemToCart, consumePendingCartCheckout, cartSummary } from "./shoppingCart.js";
import CustomerCRM from "./CustomerCRM.jsx";

const MEASUREMENT_PROFILES = {
  "General body profile": [["chest","Chest / bust circumference"],["waist","Natural waist"],["abdomen","Abdomen"],["hip","Full hip / seat"],["shoulder","Shoulder width"],["neck","Neck circumference"],["upperArm","Upper arm"],["wrist","Wrist"]],
  "Men’s shirt": [["neck","Neck circumference"],["shoulder","Shoulder width"],["chest","Chest circumference"],["waist","Waist"],["abdomen","Abdomen"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["bicep","Bicep"],["wrist","Wrist"],["armhole","Armhole"],["shirtLength","Shirt length"],["acrossBack","Back width"]],
  "Trousers": [["waist","Trouser waist"],["hip","Trouser hip / seat"],["thigh","Thigh"],["knee","Knee"],["inseam","Inseam"],["outseam","Outseam"],["crotch","Crotch depth / rise"],["frontRise","Front rise"],["backRise","Back rise"],["ankle","Ankle opening"]],
  "Dress / Gown": [["bust","Bust circumference"],["underBust","Underbust"],["upperWaist","Upper waist"],["waist","Natural waist"],["hip","Full hip"],["shoulder","Shoulder"],["shoulderToBust","Shoulder to bust point"],["bustPoint","Bust point height"],["bustSeparation","Bust separation"],["frontWaistLength","Front waist length"],["backWaistLength","Back waist length"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["elbow","Elbow"],["wrist","Wrist"],["armhole","Armhole"],["dressLength","Dress length"]],
  "Skirt": [["waist","Waist"],["upperWaist","Upper waist"],["hip","Full hip"],["waistToHip","Waist to hip"],["skirtLength","Skirt length"]],
  "Jacket": [["neck","Neck circumference"],["chest","Chest circumference"],["waist","Waist"],["abdomen","Abdomen"],["hip","Hip"],["shoulder","Shoulder"],["acrossBack","Back width"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["bicep","Bicep"],["wrist","Wrist"],["armhole","Armhole"],["jacketLength","Jacket length"]],
  "Blouse": [["bust","Bust circumference"],["underBust","Underbust"],["waist","Waist"],["hip","Hip"],["shoulder","Shoulder"],["shoulderToBust","Shoulder to bust point"],["bustSeparation","Bust separation"],["frontWaistLength","Front waist length"],["backWaistLength","Back waist length"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["elbow","Elbow"],["wrist","Wrist"],["armhole","Armhole"],["blouseLength","Blouse length"]],
  "Agbada": [["neck","Neck circumference"],["shoulder","Shoulder width"],["chest","Chest circumference"],["waist","Waist"],["abdomen","Abdomen"],["hip","Hip"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["wrist","Wrist"],["shirtLength","Agbada inner / top length"],["acrossBack","Back width"]],
  "Senator wear": [["neck","Neck circumference"],["shoulder","Shoulder width"],["chest","Chest circumference"],["waist","Waist"],["abdomen","Abdomen"],["hip","Hip"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["wrist","Wrist"],["shirtLength","Senator top length"],["acrossBack","Back width"],["trouserWaist","Trouser waist"],["trouserHip","Trouser hip"],["thigh","Thigh"],["inseam","Inseam"],["outseam","Outseam"],["crotch","Crotch depth"],["ankle","Ankle opening"]],
  "Bridal / Special occasion": [["bust","Bust circumference"],["underBust","Underbust"],["upperWaist","Upper waist"],["waist","Natural waist"],["hip","Full hip"],["shoulder","Shoulder"],["shoulderToBust","Shoulder to bust point"],["bustSeparation","Bust separation"],["frontWaistLength","Front waist length"],["backWaistLength","Back waist length"],["sleeve","Sleeve length"],["upperArm","Upper arm"],["elbow","Elbow"],["wrist","Wrist"],["armhole","Armhole"],["dressLength","Garment length"]]
};
const ALL_MEASUREMENT_FIELDS = ["chest","waist","hip","shoulder","sleeve","length","neck","inseam","bicep","wrist","armhole","shirtLength","acrossBack","outseam","thigh","knee","ankle","frontRise","backRise","bust","underBust","bustPoint","dressLength","waistToHip","skirtLength","jacketLength","blouseLength","abdomen","upperArm","elbow","shoulderToBust","bustSeparation","frontWaistLength","backWaistLength","upperWaist","crotch","trouserWaist","trouserHip"];

const MEASUREMENT_FIELD_GUIDANCE = {
  chest: "circumference", waist: "circumference", upperWaist: "circumference", abdomen: "circumference", hip: "circumference", neck: "circumference",
  bust: "circumference", underBust: "circumference", bicep: "circumference", upperArm: "circumference", elbow: "circumference", wrist: "circumference",
  thigh: "circumference", knee: "circumference", ankle: "circumference", bustSeparation: "span",
  shoulder: "span", acrossBack: "span", armhole: "circumference",
  sleeve: "length", length: "length", inseam: "length", outseam: "length", crotch: "length",
  shirtLength: "length", dressLength: "length", skirtLength: "length", jacketLength: "length",
  blouseLength: "length", waistToHip: "length", frontRise: "length", backRise: "length", bustPoint: "length",
  shoulderToBust: "length", frontWaistLength: "length", backWaistLength: "length"
};
function getMeasurementWarnings(form) {
  const fields = MEASUREMENT_PROFILES[form.garmentType] || MEASUREMENT_PROFILES["General body profile"];
  return fields.flatMap(([key, label]) => {
    const raw = String(form[key] ?? "").trim();
    if (!raw || !Number.isFinite(Number(raw)) || Number(raw) <= 0) return [];
    const cm = Number(form.unit === "in" ? Number(raw) * 2.54 : raw);
    const kind = MEASUREMENT_FIELD_GUIDANCE[key] || "length";
    const limits = kind === "circumference" ? [20, 220] : kind === "span" ? [5, 100] : [5, 220];
    if (cm < limits[0] || cm > limits[1]) return [`${label} (${cm.toFixed(1)} cm) looks unusual. Please check the tape position, unit and entry.`];
    return [];
  });
}



function productionStageLabel(value) {
  return PRODUCTION_STAGES.find(([stage]) => stage === value)?.[1] || String(value || "Order received").replaceAll("_", " ");
}

function productionStageProgress(value) {
  const index = PRODUCTION_STAGES.findIndex(([stage]) => stage === (value || "received"));
  const safeIndex = Math.max(0, index);
  return { current: safeIndex + 1, total: PRODUCTION_STAGES.length, percent: Math.round(((safeIndex + 1) / PRODUCTION_STAGES.length) * 100) };
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const QUOTE_LINE_ITEMS = ["Garment / agreed scope", "Fabric", "Labour", "Design", "Accessories", "Delivery"];

export default function Portal({ onClose, initialMode = "login", initialSection = "" }) {
  const { user, claims, loading, configured } = useAuth();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountNavItems, setAccountNavItems] = useState([]);
  const [activeAccountSection, setActiveAccountSection] = useState("");
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState("manager");
  const [staffMembers, setStaffMembers] = useState([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerLoading, setCustomerLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [customerForm, setCustomerForm] = useState({ displayName: "", phone: "", address: "" });
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderForm, setOrderForm] = useState({ customerUid: "", item: "", description: "", amount: "", dueDate: "" });
  const [quoteEdits, setQuoteEdits] = useState({});
  const [orderDesignerEdits, setOrderDesignerEdits] = useState({});
  const [deliveryDateEdits, setDeliveryDateEdits] = useState({});
  const [myOrders, setMyOrders] = useState([]);
  const [myProductReviews, setMyProductReviews] = useState([]);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [moderationReviews, setModerationReviews] = useState([]);
  const [customerNotifications, setCustomerNotifications] = useState([]);
  const [notificationLimit, setNotificationLimit] = useState(20);
  const [customerOrderForm, setCustomerOrderForm] = useState({ category: "Men’s clothing", item: "", fabric: "", colour: "", quantity: "1", instructions: "", measurementMethod: "I need a measurement appointment", preferredDate: "", deliveryMethod: "Collection at the studio" });
  const [profileForm, setProfileForm] = useState({ displayName: "", phone: "", address: "" });
  const [profileLoading, setProfileLoading] = useState(false);
  const [measurementForm, setMeasurementForm] = useState({ profileName: "My measurements", garmentType: "General body profile", chest: "", waist: "", hip: "", shoulder: "", sleeve: "", length: "", neck: "", inseam: "", bicep: "", wrist: "", armhole: "", shirtLength: "", acrossBack: "", outseam: "", thigh: "", knee: "", ankle: "", frontRise: "", backRise: "", bust: "", underBust: "", bustPoint: "", dressLength: "", waistToHip: "", skirtLength: "", jacketLength: "", blouseLength: "", unit: "cm", notes: "", customFields: {} });
  const [measurements, setMeasurements] = useState([]);
  const [measurementsLoading, setMeasurementsLoading] = useState(false);
  const [editingMeasurementId, setEditingMeasurementId] = useState("");
  const [trainingForm, setTrainingForm] = useState({ course: "Fashion Design", mode: "Onsite practical training", message: "" });
  const [trainingEnquiries, setTrainingEnquiries] = useState([]);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [allMeasurements, setAllMeasurements] = useState([]);
  const [designerMeasurementForm, setDesignerMeasurementForm] = useState({ customerUid: "", profileName: "", garmentType: "General body profile", unit: "cm", notes: "", customFields: {}, ...Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, ""])) });
  const [allTrainingEnquiries, setAllTrainingEnquiries] = useState([]);
  const [contactEnquiries, setContactEnquiries] = useState([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(false);
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState("ALL");
  const [appointments, setAppointments] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSearch, setSupportSearch] = useState("");
  const [supportStatusFilter, setSupportStatusFilter] = useState("all");
  const [supportForm, setSupportForm] = useState({ category: "Order enquiry", subject: "", message: "" });
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentForm, setAppointmentForm] = useState({ service: "Measurement", appointmentDate: "", appointmentTime: "", purpose: "" });
  const [appointmentEdits, setAppointmentEdits] = useState({});
  const [appointmentAssignmentEdits, setAppointmentAssignmentEdits] = useState({});
  const [designerAvailabilityEdits, setDesignerAvailabilityEdits] = useState({});
  const [payments, setPayments] = useState([]);
  const [paymentDeclarations, setPaymentDeclarations] = useState([]);
  const [declarationForm, setDeclarationForm] = useState({ orderId: "", amount: "", reference: "", transferDate: localDateString(), payerName: "", note: "" });
  const [paymentEvidenceFile, setPaymentEvidenceFile] = useState(null);
  const [selectedPaymentAccount, setSelectedPaymentAccount] = useState("0");
  const [declarationsLoading, setDeclarationsLoading] = useState(false);
  const [companyProfileDraft, setCompanyProfileDraft] = useState({ companyName: "MR FOP FASHIONS COMPANY NIGERIA LIMITED", phone: "+234 805 547 2913", whatsapp: "+234 805 547 2913", email: "mrfopvi@gmail.com", address: "Bonojo Road, Eka Junction, via Blooms Pharmacy Store, Ijebu Ode, Ogun State, Nigeria", openingHours: "Monday–Saturday, 9:00 AM–6:00 PM (West Africa Time)", mission: "To make customers feel brand new and happy always through excellent and professional services.", vision: "To be recognized as a leading service delivery company providing maximum customer satisfaction.", businessScope: "Clothing Designing and Industrial Tailoring; Fashion Institute and Professional Fashion Training.", companyHistory: "", coreValues: "", brandPhilosophy: "", fashionExpertise: "", leadershipInfo: "", trainingOverview: "" });
  const defaultBankAccounts = [
    { bankName: "Loma Bank", accountName: "", accountNumber: "0061030714" },
    { bankName: "FCMB", accountName: "", accountNumber: "2209515029" }
  ];
  const [paymentInstructions, setPaymentInstructions] = useState({ accounts: defaultBankAccounts, instructions: "Please confirm the registered account name with MR FOP FASHIONS before making a transfer." });
  const [paymentInstructionsDraft, setPaymentInstructionsDraft] = useState({ accounts: defaultBankAccounts, instructions: "Please confirm the registered account name with MR FOP FASHIONS before making a transfer." });
  const [driveIntegrationDraft, setDriveIntegrationDraft] = useState({
    clientId: String(import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID || ""),
    folderId: String(import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || "")
  });
  const [declarationReviewNotes, setDeclarationReviewNotes] = useState({});
  const [paymentForm, setPaymentForm] = useState({ orderId: "", amount: "", method: "Bank transfer", reference: "", note: "" });
  const businessConfig = useBusinessConfig();
  // keep form selections valid when the owner changes the option lists
  useEffect(() => {
    const methods = businessConfig.paymentMethods?.length ? businessConfig.paymentMethods : ["Cash", "Bank transfer", "POS", "Card", "Other"];
    const categories = businessConfig.clothingCategories?.length ? businessConfig.clothingCategories : ["Men’s clothing"];
    setAppointmentForm(f => businessConfig.appointmentTypes.includes(f.service) ? f : { ...f, service: businessConfig.appointmentTypes[0] });
    setExpenseForm(f => ({
      ...f,
      category: businessConfig.expenseCategories.includes(f.category) ? f.category : businessConfig.expenseCategories[0],
      method: methods.includes(f.method) ? f.method : methods[0]
    }));
    setPaymentForm(f => methods.includes(f.method) ? f : { ...f, method: methods[0] });
    setSaleForm(f => methods.includes(f.paymentMethod) ? f : { ...f, paymentMethod: methods[0] });
    setPosReturnForm(f => methods.includes(f.refundMethod) ? f : { ...f, refundMethod: methods[0] });
    setCustomerOrderForm(f => categories.includes(f.category) ? f : { ...f, category: categories[0] });
  }, [businessConfig]);
  const [products, setProducts] = useState([]);
  const [catalogueFilters, setCatalogueFilters] = useState(DEFAULT_CATALOGUE_FILTERS);
  const catalogueVisible = useMemo(() => sortProducts(filterProducts(products, catalogueFilters), catalogueFilters.sort), [products, catalogueFilters]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [favouriteProductIds, setFavouriteProductIds] = useState([]);
  const [sales, setSales] = useState([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [posReturns, setPosReturns] = useState([]);
  const [posReturnsLoading, setPosReturnsLoading] = useState(false);
  const [posReturnForm, setPosReturnForm] = useState({ saleId: "", productId: "", quantity: "1", refundMethod: "Cash", reason: "" });
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const portalDialogRef = useRef(null);
  const initialRouteHandledRef = useRef(false);
  const portalReturnFocusRef = useRef(null);
  const receiptDialogRef = useRef(null);
  const receiptReturnFocusRef = useRef(null);
  const [expenses, setExpenses] = useState([]);
  const [expensesLoading, setExpensesLoading] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ title: "", category: "Operations", amount: "", expenseDate: localDateString(), method: "Cash", note: "" });
  const [expenseEditingId, setExpenseEditingId] = useState("");
  const [financePeriod, setFinancePeriod] = useState("month");
  const [financeStart, setFinanceStart] = useState(localDateString(new Date(new Date().getFullYear(),new Date().getMonth(),1)));
  const [financeEnd, setFinanceEnd] = useState(localDateString());
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("All");
  const [saleCart, setSaleCart] = useState([]);
  const [saleProductId, setSaleProductId] = useState("");
  const [saleQuantity, setSaleQuantity] = useState("1");
  const [saleForm, setSaleForm] = useState({ customerName: "", paymentMethod: "Cash", amountPaid: "", discountPercent: "0" });
  const [portalBasket, setPortalBasket] = useState(() => loadCart());
  const [editingProductId, setEditingProductId] = useState("");
  const productFormRef = useRef(null);
  const [productForm, setProductForm] = useState({ name: "", sku: "", category: "Custom clothing", description: "", price: "", costPrice: "", stock: "0", imageUrl: "", galleryImages: "", availableColors: "", fabricOptions: "", customizationOptions: "", availableSizes: "", featured: false, barcode: "", published: false, availability: "available" });
  const [productGallerySelection, setProductGallerySelection] = useState({});
  const [selectedProductDetail, setSelectedProductDetail] = useState(null);
  const [productImageFiles, setProductImageFiles] = useState([]);
  const [productImagesUploading, setProductImagesUploading] = useState(false);
  const [stockAdjustments, setStockAdjustments] = useState({});

  useEffect(() => {
    if (!selectedReceipt) return;
    receiptReturnFocusRef.current = document.activeElement;
    const dialog = receiptDialogRef.current;
    const getFocusable = () => Array.from(dialog?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || []);
    getFocusable()[0]?.focus();
    function handleReceiptKeys(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSelectedReceipt(null);
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (!items.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener("keydown", handleReceiptKeys);
    return () => {
      document.removeEventListener("keydown", handleReceiptKeys);
      if (receiptReturnFocusRef.current?.isConnected) receiptReturnFocusRef.current.focus();
    };
  }, [selectedReceipt]);
  useEffect(() => {
    portalReturnFocusRef.current = document.activeElement;
    const dialog = portalDialogRef.current;
    const getFocusable = () => Array.from(dialog?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || []);
    getFocusable()[0]?.focus();
    function handlePortalKeys(event) {
      if (document.querySelector('[role="dialog"][aria-label="Sales receipt"]')) return;
      if (event.key === "Escape") { event.preventDefault(); onClose?.(); return; }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (!items.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", handlePortalKeys);
    return () => {
      document.removeEventListener("keydown", handlePortalKeys);
      if (portalReturnFocusRef.current?.isConnected) portalReturnFocusRef.current.focus();
    };
  }, [onClose]);
  const filteredSupportTickets = supportTickets.filter(ticket => {
    const statusMatches = supportStatusFilter === "all" || (ticket.status || "open") === supportStatusFilter;
    const needle = supportSearch.trim().toLowerCase();
    const searchMatches = !needle || [ticket.subject, ticket.message, ticket.customerName, ticket.customerEmail, ticket.category, ticket.id]
      .some(value => String(value || "").toLowerCase().includes(needle));
    return statusMatches && searchMatches;
  });
  const canUpdateProduction = !!(claims.superAdmin || ["manager", "sales", "tailor"].includes(claims.staffRole));
  const canManageSupport = !!(claims.superAdmin || ["manager", "sales", "tailor", "institute"].includes(claims.staffRole));
  const canManageCRM = !!(claims.superAdmin || ["manager", "sales"].includes(claims.staffRole));
  const canOperatePOS = !!(claims.superAdmin || ["manager", "sales"].includes(claims.staffRole));
  const canViewPOS = !!(claims.superAdmin || ["manager", "sales", "finance"].includes(claims.staffRole));
  const sym = businessConfig.businessRules?.currencySymbol || "₦";

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "register") {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() });
        await setDoc(doc(db, "users", credential.user.uid), {
          uid: credential.user.uid, displayName: name.trim(), email: email.trim().toLowerCase(),
          accountType: "customer", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await sendEmailVerification(credential.user);
        setMessage("Your customer account has been created. Please check your email to verify your address.");
      } else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) { setError(err.message || "Unable to complete your request."); }
    finally { setBusy(false); }
  }

  async function sendPasswordReset() {
    setBusy(true); setError(""); setMessage("");
    try {
      const address = email.trim();
      if (!address) throw new Error("Enter the email address registered to your account.");
      await sendPasswordResetEmail(auth, address);
      setMessage("If an account exists for this email, Firebase has sent a password-reset link. Check your inbox and spam folder.");
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        setMessage("If an account exists for this email, Firebase has sent a password-reset link. Check your inbox and spam folder.");
      } else setError(err.message || "Could not send the password-reset email.");
    } finally { setBusy(false); }
  }

  async function resendVerification() {
    if (!user) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await sendEmailVerification(user);
      setMessage("A new verification email has been sent. Check your inbox and spam folder.");
    } catch (err) { setError(err.message || "Could not send the verification email."); }
    finally { setBusy(false); }
  }

  async function refreshVerification() {
    if (!user) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await reload(user);
      if (auth.currentUser?.emailVerified) {
        setMessage("Your email is verified. Thank you.");
        window.location.reload();
      } else setMessage("Firebase has not detected verification yet. Open the link in your email, then try again.");
    } catch (err) { setError(err.message || "Could not refresh verification status."); }
    finally { setBusy(false); }
  }

  async function loadProgressUpdates(order) {
    const snapshot = await getDocs(query(collection(db, "orders", order.id, "progressUpdates")));
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  }

  async function uploadProductionPhoto(order, file) {
    if (!file) return;
    if (!(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole))) { setError("You do not have permission to upload production photos."); return; }
    const allowedTypes = ["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"];
    if (!allowedTypes.includes(file.type)) { setError("Upload a JPG, PNG, WebP, MP4, WebM or MOV file."); return; }
    const maxBytes = 20 * 1024 * 1024;
    if (file.size > maxBytes) { setError(file.type.startsWith("video/") ? "Each production video must be 20 MB or smaller." : "Each production image must be 20 MB or smaller."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const caption = (window.prompt("Add a short customer-visible note for this production photo (optional)") || "").trim().slice(0, 240);
      const updateRef = doc(collection(db, "orders", order.id, "progressUpdates"));
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "production-photo";
      const driveFile = await uploadFileToGoogleDrive(file, { folder: "Production/" + order.id, orderId: order.id, orderNumber: order.orderNumber || order.id, customerUid: order.customerUid, customerEmail: order.customerEmail || "", uploadedBy: user.uid, caption, idToken: await user.getIdToken() });
      const photoUrl = driveFile.webViewLink || driveFile.url;
      const update = { orderId: order.id, orderNumber: order.orderNumber || order.id, customerUid: order.customerUid, stage: order.status || "received", stageLabel: productionStageLabel(order.status), caption, photoUrl, driveFileId: driveFile.fileId, driveUrl: driveFile.webViewLink || "", previewUrl: driveFile.previewUrl || "", drivePreviewUrl: driveFile.drivePreviewUrl || "", storagePath: "Google Drive/" + driveFile.fileId, fileName: safeName, contentType: file.type, size: file.size, mediaType: file.type.startsWith("video/") ? "video" : "image", uploadedByUid: user.uid, uploadedByName: user.displayName || user.email || "Production team", createdAt: serverTimestamp() };
      await setDoc(updateRef, update);
      const noticeRef = doc(collection(db, "notifications"));
      await setDoc(noticeRef, { customerUid: order.customerUid, orderId: order.id, orderNumber: order.orderNumber || order.id, type: "production_photo", title: "New production photo added", message: caption || "The team has shared a new photo of your order at the " + productionStageLabel(order.status) + " stage.", stage: order.status || "received", stageLabel: productionStageLabel(order.status), createdAt: serverTimestamp(), readAt: null });
      const visibleUpdate = { ...update, id: updateRef.id, createdAt: { toDate: () => new Date() } };
      setOrders(items => items.map(item => item.id === order.id ? { ...item, progressUpdates: [...(item.progressUpdates || []), visibleUpdate] } : item));
      setMyOrders(items => items.map(item => item.id === order.id ? { ...item, progressUpdates: [...(item.progressUpdates || []), visibleUpdate] } : item));
      setMessage((file.type.startsWith("video/") ? "Production video" : "Production photo") + " saved to Google Drive and customer notified.");
    } catch (err) { setError(err.message || "Could not upload the production photo."); }
    finally { setBusy(false); }
  }

  async function uploadCustomerReference(order, file) {
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) { setError("Upload a JPG, PNG, WebP image or PDF."); return; }
    if (file.size > 15 * 1024 * 1024) { setError("Each reference file must be 15 MB or smaller."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const uploaded = await uploadFileToGoogleDrive(file, {
        storageOwner: "customer",
        idToken: await user.getIdToken(),
        shareWithEmail: "mrfopvi@gmail.com",
        orderId: order.id,
        uploadedBy: user.uid,
        folder: "Customer Reference Designs"
      });
      const referenceRef = doc(collection(db, "orders", order.id, "referenceDesigns"));
      const record = {
        orderId: order.id,
        customerUid: user.uid,
        fileId: uploaded.fileId,
        fileName: uploaded.name,
        contentType: uploaded.mimeType,
        size: uploaded.size,
        driveUrl: uploaded.webViewLink,
        createdAt: serverTimestamp()
      };
      await setDoc(referenceRef, record);
      const visible = { ...record, id: referenceRef.id, createdAt: { toDate: () => new Date() } };
      setMyOrders(items => items.map(item => item.id === order.id ? { ...item, referenceDesigns: [...(item.referenceDesigns || []), visible] } : item));
      setMessage("Reference design uploaded and shared with MR FOP FASHIONS at mrfopvi@gmail.com.");
    } catch (err) { setError(err.message || "Could not upload your reference design."); }
    finally { setBusy(false); }
  }

  async function loadOrders() {
    if (!claims.superAdmin && !["manager", "sales", "tailor"].includes(claims.staffRole)) { setOrders([]); return; }
    setOrdersLoading(true); setError("");
    try {
      const orderQuery = claims.staffRole === "tailor"
        ? query(collection(db, "orders"), where("assignedDesignerUid", "==", user.uid))
        : collection(db, "orders");
      const snapshot = await getDocs(orderQuery);
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      const enriched = await Promise.all(rows.map(async order => {
        const [events, progressUpdates, referenceSnapshot] = await Promise.all([
          getDocs(query(collection(db, "orders", order.id, "events"))),
          loadProgressUpdates(order),
          getDocs(collection(db, "orders", order.id, "referenceDesigns"))
        ]);
        return { ...order, referenceDesigns: referenceSnapshot.docs.map(item => ({ id: item.id, ...item.data() })), events: events.docs.map(event => ({ id: event.id, ...event.data() })).sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)), progressUpdates };
      }));
      setOrders(enriched.sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load orders."); }
    finally { setOrdersLoading(false); }
  }

  async function loadMyOrders() {
    if (!user || claims.superAdmin || claims.staffRole) return;
    try {
      const snapshot = await getDocs(query(collection(db, "orders"), where("customerUid", "==", user.uid)));
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      const enriched = await Promise.all(rows.map(async order => {
        const [events, progressUpdates, referenceSnapshot] = await Promise.all([
          getDocs(query(collection(db, "orders", order.id, "events"))),
          loadProgressUpdates(order),
          getDocs(collection(db, "orders", order.id, "referenceDesigns"))
        ]);
        return { ...order, referenceDesigns: referenceSnapshot.docs.map(item => ({ id: item.id, ...item.data() })), events: events.docs.map(event => ({ id: event.id, ...event.data() })).sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)), progressUpdates };
      }));
      setMyOrders(enriched.sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      const reviewSnapshot = await getDocs(query(collection(db, "reviews"), where("customerUid", "==", user.uid)));
      setMyProductReviews(reviewSnapshot.docs.map(item => ({ id: item.id, ...item.data() })));
      const noticeSnapshot = await getDocs(query(collection(db, "notifications"), where("customerUid", "==", user.uid)));
      setCustomerNotifications(noticeSnapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load your orders."); }
  }

  async function submitOrderReview(order) {
    if (!user || claims.staffRole || claims.superAdmin || order.status !== "delivered") return;
    const draft = reviewDrafts[order.id] || { rating: "5", comment: "" };
    if (myProductReviews.some(item => item.orderId === order.id)) { setError("A review has already been submitted for this order."); return; }
    const comment = String(draft.comment || "").trim();
    const rating = Number(draft.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { setError("Choose a rating from 1 to 5."); return; }
    if (comment.length < 10 || comment.length > 1000) { setError("Write a review between 10 and 1,000 characters."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const reviewRef = doc(db, "reviews", order.id);
      await setDoc(reviewRef, { orderId: order.id, customerUid: user.uid, customerName: profileForm.displayName || user.displayName || "Verified customer", rating, comment, status: "pending", createdAt: serverTimestamp() });
      setMyProductReviews(items => [...items, { id: reviewRef.id, orderId: order.id, rating, comment, status: "pending" }]);
      setReviewDrafts(current => ({ ...current, [order.id]: { rating: "5", comment: "" } }));
      setMessage("Thank you. Your review has been submitted for moderation and will appear publicly only after approval.");
    } catch (err) { setError(err.message || "Could not submit your review."); }
    finally { setBusy(false); }
  }

  async function loadReviewModeration() {
    if (!claims.superAdmin && claims.staffRole !== "manager") return;
    try {
      const snapshot = await getDocs(query(collection(db, "reviews"), where("status", "==", "pending")));
      setModerationReviews(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load reviews for moderation."); }
  }

  async function moderateReview(review, status) {
    if (!(claims.superAdmin || claims.staffRole === "manager") || !["approved", "rejected"].includes(status)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "reviews", review.id), { status, moderatedAt: serverTimestamp(), moderatedBy: user.uid });
      setModerationReviews(items => items.filter(item => item.id !== review.id));
      setMessage("Review " + status + ".");
    } catch (err) { setError(err.message || "Could not moderate review."); }
    finally { setBusy(false); }
  }

  async function markCustomerNotificationRead(notification) {
    if (!user || !notification?.id || notification.readAt) return;
    try {
      await updateDoc(doc(db, "notifications", notification.id), { readAt: serverTimestamp() });
      setCustomerNotifications(items => items.map(item => item.id === notification.id ? { ...item, readAt: { seconds: Math.floor(Date.now() / 1000) } } : item));
    } catch (err) { setError(err.message || "Could not update notification."); }
  }

  async function markAllCustomerNotificationsRead() {
    const unread = customerNotifications.filter(item => !item.readAt);
    if (!unread.length || !user) return;
    setBusy(true); setError("");
    try {
      const batch = writeBatch(db);
      unread.forEach(item => batch.update(doc(db, "notifications", item.id), { readAt: serverTimestamp() }));
      await batch.commit();
      setCustomerNotifications(items => items.map(item => item.readAt ? item : { ...item, readAt: { seconds: Math.floor(Date.now() / 1000) } }));
    } catch (err) { setError(err.message || "Could not mark notifications as read."); }
    finally { setBusy(false); }
  }

  async function loadMyProfile() {
    if (!user || claims.superAdmin || claims.staffRole) return;
    setProfileLoading(true);
    try {
      const snapshot = await getDoc(doc(db, "users", user.uid));
      const data = snapshot.exists() ? snapshot.data() : {};
      setProfileForm({ displayName: data.displayName || user.displayName || "", phone: data.phone || "", address: data.address || "" });
    } catch (err) { setError(err.message || "Could not load your profile."); }
    finally { setProfileLoading(false); }
  }

  function makeExportSafe(value) {
    if (value == null) return value;
    if (typeof value?.toDate === "function") return value.toDate().toISOString();
    if (Array.isArray(value)) return value.map(makeExportSafe);
    if (typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key,item]) => [key, makeExportSafe(item)]));
    return value;
  }

  async function exportMyData() {
    if (!user || claims.superAdmin || claims.staffRole) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const ownQuery = async (collectionName, field = "customerUid") => {
        const snapshot = await getDocs(query(collection(db, collectionName), where(field, "==", user.uid)));
        return snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      };
      const [profileSnapshot, orderRows, appointmentRows, measurementRows, trainingRows, paymentRows, declarationRows, supportRows, notificationRows, refundRows, privacyRows, referralRows, corporateRows, reviewRows, favouriteSnapshot] = await Promise.all([
        getDoc(doc(db, "users", user.uid)),
        ownQuery("orders"),
        ownQuery("appointments"),
        ownQuery("measurements"),
        ownQuery("trainingEnquiries"),
        ownQuery("payments"),
        ownQuery("paymentDeclarations"),
        ownQuery("supportTickets"),
        ownQuery("notifications"),
        ownQuery("refunds"),
        ownQuery("privacyRequests"),
        ownQuery("referralClaims"),
        ownQuery("corporateRequests"),
        ownQuery("reviews"),
        getDocs(collection(db, "customerFavourites", user.uid, "items"))
      ]);
      const ordersWithEvents = await Promise.all(orderRows.map(async order => {
        const eventSnapshot = await getDocs(collection(db, "orders", order.id, "events"));
        return { ...order, events: eventSnapshot.docs.map(event => ({ id: event.id, ...event.data() })) };
      }));
      const exportData = {
        exportName: "MR FOP FASHIONS customer data export",
        exportedAt: new Date().toISOString(),
        account: { uid: user.uid, email: user.email || "", emailVerified: !!user.emailVerified, authDisplayName: user.displayName || "" },
        profile: profileSnapshot.exists() ? profileSnapshot.data() : null,
        orders: ordersWithEvents,
        appointments: appointmentRows,
        measurements: measurementRows,
        trainingEnquiries: trainingRows,
        payments: paymentRows,
        paymentDeclarations: declarationRows,
        refunds: refundRows,
        privacyRequests: privacyRows,
        referralClaims: referralRows,
        corporateRequests: corporateRows,
        reviews: reviewRows,
        savedDesigns: favouriteSnapshot.docs.map(item => ({ id: item.id, ...item.data() })),
        supportTickets: supportRows,
        notifications: notificationRows,
        scopeNote: "This export contains the customer account and customer-owned records available through the portal at export time, including refund/privacy requests, referrals, corporate enquiries, reviews, saved designs and in-app notifications. It does not include private staff notes, internal finance records, records stored in external services, or files that are not stored in these Firestore records."
      };
      const json = JSON.stringify(makeExportSafe(exportData), null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "MR-FOP-my-data-" + localDateString() + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Your customer data export has been prepared. Store the downloaded file securely because it contains personal and measurement information.");
    } catch (err) { setError(err.message || "Could not prepare your data export. Please try again."); }
    finally { setBusy(false); }
  }

  async function changeMyPassword(e) {
    e.preventDefault();
    if (!auth.currentUser || !user?.email) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (newPassword.length < 8) throw new Error("Your new password must contain at least 8 characters.");
      if (newPassword !== confirmNewPassword) throw new Error("The new password and confirmation do not match.");
      if (currentPassword === newPassword) throw new Error("Choose a new password that is different from your current password.");
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPassword);
      setCurrentPassword(""); setNewPassword(""); setConfirmNewPassword("");
      setMessage("Your password has been changed. Use the new password the next time you sign in.");
    } catch (err) {
      const friendly = err.code === "auth/wrong-password" || err.code === "auth/invalid-credential"
        ? "The current password is incorrect. Please check it and try again."
        : err.code === "auth/weak-password"
          ? "Firebase rejected that password as too weak. Choose a stronger password."
          : err.code === "auth/requires-recent-login"
            ? "For security, sign out and sign in again before changing your password."
            : err.message || "Could not change your password. Please try again.";
      setError(friendly);
    } finally { setBusy(false); }
  }

  async function saveMyProfile(e) {
    e.preventDefault();
    if (!user || claims.superAdmin || claims.staffRole) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const displayName = profileForm.displayName.trim();
      if (!displayName) throw new Error("Enter your full name.");
      await updateDoc(doc(db, "users", user.uid), { displayName, phone: profileForm.phone.trim(), address: profileForm.address.trim(), updatedAt: serverTimestamp() });
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName });
      setMessage("Your profile has been updated successfully.");
    } catch (err) { setError(err.message || "Could not update your profile."); }
    finally { setBusy(false); }
  }

  async function loadMeasurements() {
    if (!user || claims.superAdmin || claims.staffRole) return;
    setMeasurementsLoading(true);
    try {
      const snapshot = await getDocs(query(collection(db, "measurements"), where("customerUid", "==", user.uid)));
      setMeasurements(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load your measurement records."); }
    finally { setMeasurementsLoading(false); }
  }

  async function saveMeasurement(e) {
    e.preventDefault();
    if (!user || claims.superAdmin || claims.staffRole) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const values = {};
      ALL_MEASUREMENT_FIELDS.forEach(key => {
        const raw = String(measurementForm[key] ?? "").trim();
        if (raw && (!Number.isFinite(Number(raw)) || Number(raw) <= 0)) throw new Error("Enter a positive number for " + key + " or leave it blank.");
        values[key] = raw ? Number((measurementForm.unit === "in" ? Number(raw) * 2.54 : Number(raw)).toFixed(1)) : null;
      });
      const activeFields = MEASUREMENT_PROFILES[measurementForm.garmentType] || MEASUREMENT_PROFILES["General body profile"];
      if (!activeFields.some(([key]) => values[key] !== null)) throw new Error("Enter at least one measurement for this garment profile.");
      const profileName = measurementForm.profileName.trim() || measurementForm.garmentType;
      const customFields = {};
      (businessConfig.customMeasurementFields || []).forEach(field => {
        const val = String(measurementForm.customFields?.[field] ?? "").trim();
        if (val) customFields[field] = val.slice(0, 60);
      });
      const measurementData = { profileName, garmentType: measurementForm.garmentType, ...values, customFields, notes: measurementForm.notes.trim(), updatedAt: serverTimestamp() };
      if (editingMeasurementId) {
        const existing = measurements.find(item => item.id === editingMeasurementId);
        if (!existing || existing.customerUid !== user.uid || existing.entrySource === "designer") throw new Error("This measurement profile cannot be edited from your account.");
        // Never overwrite silently: keep the previous values as an append-only revision (also enforced by firestore.rules).
        const revision = buildRevision({ measurement: existing, fieldKeys: ALL_MEASUREMENT_FIELDS, user, role: "customer", reason: "Updated by customer" });
        const batch = writeBatch(db);
        batch.set(doc(db, "measurements", editingMeasurementId, "revisions", String(revision.revision)), { ...revision, createdAt: serverTimestamp() });
        batch.update(doc(db, "measurements", editingMeasurementId), { ...measurementData, revision: revision.revision });
        await batch.commit();
        setMessage("Your measurement profile has been updated successfully. The previous values are kept in its revision history.");
      } else {
        await addDoc(collection(db, "measurements"), {
          customerUid: user.uid, customerName: user.displayName || profileForm.displayName || "",
          ...measurementData, createdAt: serverTimestamp()
        });
        setMessage("Your garment measurement profile has been saved. Values are stored in centimetres.");
      }
      setEditingMeasurementId("");
      setMeasurementForm(current => ({ ...current, profileName: "My measurements", ...Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, ""])), unit: "cm", notes: "", customFields: {} }));
      await loadMeasurements();
    } catch (err) { setError(err.message || "Could not save your measurements."); }
    finally { setBusy(false); }
  }

  function editMeasurementProfile(item) {
    if (!item || item.customerUid !== user?.uid || item.entrySource === "designer") return;
    const values = Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, item[key] == null ? "" : String(item[key])]));
    setEditingMeasurementId(item.id);
    setMeasurementForm(current => ({ ...current, ...values, profileName: item.profileName || item.garmentType || "Saved profile", garmentType: item.garmentType || "General body profile", unit: "cm", notes: item.notes || "", customFields: { ...(item.customFields || {}) } }));
    setMessage("Editing your saved measurement profile. Save changes to update this profile.");
    document.getElementById("measurement-manual-entry")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelMeasurementEdit() {
    setEditingMeasurementId("");
    setMeasurementForm(current => ({ ...current, profileName: "My measurements", ...Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, ""])), unit: "cm", notes: "", customFields: {} }));
    setMessage("Measurement editing cancelled.");
  }

  async function deleteMeasurementProfile(item) {
    if (!user || !item || item.customerUid !== user.uid || item.entrySource === "designer") return;
    if (!window.confirm("Delete this measurement profile? This cannot be undone.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await deleteDoc(doc(db, "measurements", item.id));
      if (editingMeasurementId === item.id) cancelMeasurementEdit();
      setMessage("Measurement profile deleted.");
      await loadMeasurements();
    } catch (err) { setError(err.message || "Could not delete this measurement profile."); }
    finally { setBusy(false); }
  }

  function reuseMeasurementProfile(item) {
    const values = Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, item[key] == null ? "" : String(item[key])]));
    setEditingMeasurementId("");
    setMeasurementForm(current => ({ ...current, ...values, profileName: (item.profileName || item.garmentType || "Saved profile") + " (copy)", garmentType: item.garmentType || "General body profile", unit: "cm", notes: item.notes || "", customFields: { ...(item.customFields || {}) } }));
    setMessage("Saved measurements loaded into the form. Review and save to create a new profile.");
  }

  async function loadTrainingEnquiries() {
    if (!user || claims.superAdmin || claims.staffRole) return;
    setTrainingLoading(true);
    try {
      const snapshot = await getDocs(query(collection(db, "trainingEnquiries"), where("customerUid", "==", user.uid)));
      setTrainingEnquiries(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load your training enquiries."); }
    finally { setTrainingLoading(false); }
  }

  async function submitTrainingEnquiry(e) {
    e.preventDefault();
    if (!user || claims.superAdmin || claims.staffRole) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await addDoc(collection(db, "trainingEnquiries"), { customerUid: user.uid, customerName: user.displayName || profileForm.displayName || "", customerEmail: user.email || "", course: trainingForm.course, mode: trainingForm.mode, message: trainingForm.message.trim(), status: "pending", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      setTrainingForm({ course: "Fashion Design", mode: "Onsite practical training", message: "" });
      setMessage("Your Fashion Institute enquiry has been submitted.");
      await loadTrainingEnquiries();
    } catch (err) { setError(err.message || "Could not submit your training enquiry."); }
    finally { setBusy(false); }
  }

  async function loadAdminCustomerServices() {
    if (!(claims.superAdmin || ["manager", "sales", "tailor"].includes(claims.staffRole))) return;
    try {
      if (claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) {
        const measurementSnapshot = await getDocs(collection(db, "measurements"));
        setAllMeasurements(measurementSnapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      }
      if (claims.superAdmin || ["manager", "sales"].includes(claims.staffRole)) {
        const userSnapshot = await getDocs(collection(db, "users"));
        setCustomers(userSnapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.displayName || "").localeCompare(b.displayName || "")));
      }
      if (claims.superAdmin || claims.staffRole === "manager") {
        const trainingSnapshot = await getDocs(collection(db, "trainingEnquiries"));
        setAllTrainingEnquiries(trainingSnapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      } else setAllTrainingEnquiries([]);
    } catch (err) { setError(err.message || "Could not load customer measurement and training records."); }
  }

  async function saveDesignerMeasurement(e) {
    e.preventDefault();
    if (!(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole))) return;
    const customer = customers.find(item => item.uid === designerMeasurementForm.customerUid) || allMeasurements.find(item => item.customerUid === designerMeasurementForm.customerUid);
    if (!customer) { setError("Select a customer with an existing measurement profile."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const values = {};
      ALL_MEASUREMENT_FIELDS.forEach(key => {
        const raw = String(designerMeasurementForm[key] ?? "").trim();
        if (raw && (!Number.isFinite(Number(raw)) || Number(raw) <= 0)) throw new Error("Enter a positive number for " + key + " or leave it blank.");
        values[key] = raw ? Number((designerMeasurementForm.unit === "in" ? Number(raw) * 2.54 : Number(raw)).toFixed(1)) : null;
      });
      const fields = MEASUREMENT_PROFILES[designerMeasurementForm.garmentType] || MEASUREMENT_PROFILES["General body profile"];
      if (!fields.some(([key]) => values[key] !== null)) throw new Error("Enter at least one measurement for this garment profile.");
      const profileName = designerMeasurementForm.profileName.trim() || designerMeasurementForm.garmentType;
      const customFields = {};
      (businessConfig.customMeasurementFields || []).forEach(field => {
        const val = String(designerMeasurementForm.customFields?.[field] ?? "").trim();
        if (val) customFields[field] = val.slice(0, 60);
      });
      const measurementRef = doc(collection(db, "measurements"));
      const noticeRef = doc(collection(db, "notifications"));
      const batch = writeBatch(db);
      batch.set(measurementRef, {
        customerUid: customer.uid || customer.customerUid, customerName: customer.displayName || customer.customerName || "Customer",
        profileName, garmentType: designerMeasurementForm.garmentType, ...values, customFields,
        notes: designerMeasurementForm.notes.trim(), entrySource: "designer",
        createdByUid: user.uid, createdByName: user.displayName || user.email || "Authorized designer",
        verificationStatus: "pending", verificationNote: "",
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      batch.set(noticeRef, {
        customerUid: customer.uid || customer.customerUid, measurementId: measurementRef.id,
        type: "measurement_review", verificationStatus: "pending",
        title: "A designer recorded measurements for you",
        message: "A new " + designerMeasurementForm.garmentType + " measurement profile was recorded by the MR FOP team. Please review it in your account and contact the team if any detail needs correction.",
        createdAt: serverTimestamp(), readAt: null
      });
      await batch.commit();
      setDesignerMeasurementForm(current => ({ ...current, profileName: "", notes: "", customFields: {}, ...Object.fromEntries(ALL_MEASUREMENT_FIELDS.map(key => [key, ""])) }));
      await loadAdminCustomerServices();
      setMessage("Designer-entered measurement profile saved. The customer has been notified and the profile is awaiting review.");
    } catch (err) { setError(err.message || "Could not save designer-entered measurements."); }
    finally { setBusy(false); }
  }

  async function reviewMeasurement(id, verificationStatus, verificationNote) {
    if (!(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) || !id) return;
    if (!["pending", "verified", "revision-needed"].includes(verificationStatus)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const measurementRef = doc(db, "measurements", id);
      const measurementSnapshot = await getDoc(measurementRef);
      if (!measurementSnapshot.exists()) throw new Error("This measurement record no longer exists.");
      const existing = measurementSnapshot.data();
      const cleanNote = String(verificationNote || "").trim().slice(0,1000);
      const statusChanged = (existing.verificationStatus || "pending") !== verificationStatus;
      const noteChanged = (existing.verificationNote || "") !== cleanNote;
      const batch = writeBatch(db);
      batch.update(measurementRef, {
        verificationStatus, verificationNote: cleanNote,
        verifiedByUid: user.uid, verifiedByName: user.displayName || user.email || "Authorized staff",
        verifiedAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      if (statusChanged || noteChanged) {
        const noticeRef = doc(collection(db, "notifications"));
        const statusText = verificationStatus === "verified" ? "verified" : verificationStatus === "revision-needed" ? "requires revision" : "returned to pending review";
        batch.set(noticeRef, {
          customerUid: existing.customerUid,
          measurementId: id,
          type: "measurement_review",
          verificationStatus,
          title: verificationStatus === "verified" ? "Your measurements have been reviewed" : verificationStatus === "revision-needed" ? "Your measurements need revision" : "Your measurement review was updated",
          message: cleanNote ? "The designer reviewed your " + (existing.profileName || existing.garmentType || "measurement") + " profile: " + cleanNote.slice(0, 360) : "Your " + (existing.profileName || existing.garmentType || "measurement") + " profile " + statusText + ". Please review your measurement record or contact the team if you need help.",
          createdAt: serverTimestamp(),
          readAt: null
        });
      }
      await batch.commit();
      setAllMeasurements(items => items.map(item => item.id === id ? { ...item, verificationStatus, verificationNote: cleanNote, verifiedByUid: user.uid, verifiedByName: user.displayName || user.email || "Authorized staff" } : item));
      setMessage(statusChanged || noteChanged ? "Measurement review saved and the customer has been notified." : "Measurement review saved.");
    } catch (err) { setError(err.message || "Could not save the measurement review."); }
    finally { setBusy(false); }
  }

  async function updateTrainingStatus(id, status) {
    if (!claims.superAdmin || !id || !["pending","contacted","accepted","declined","completed"].includes(status)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const enquiryRef = doc(db, "trainingEnquiries", id);
      const noticeRef = doc(collection(db, "notifications"));
      await runTransaction(db, async transaction => {
        const enquirySnap = await transaction.get(enquiryRef);
        if (!enquirySnap.exists()) throw new Error("This training enquiry no longer exists.");
        const enquiry = enquirySnap.data();
        if (enquiry.status === status) return;
        transaction.update(enquiryRef, { status, updatedAt: serverTimestamp() });
        transaction.set(noticeRef, {
          customerUid: enquiry.customerUid,
          trainingEnquiryId: id,
          type: "training_update",
          trainingStatus: status,
          title: "Your Fashion Institute enquiry was updated",
          message: "Your training enquiry status is now: " + status.replaceAll("_", " ") + ". Sign in to view your enquiry and contact the team if you need clarification.",
          createdAt: serverTimestamp(),
          readAt: null
        });
      });
      setAllTrainingEnquiries(items => items.map(item => item.id === id ? { ...item, status } : item));
      setMessage("Training enquiry status updated and the customer has been notified.");
    } catch (err) { setError(err.message || "Could not update the training enquiry."); }
    finally { setBusy(false); }
  }

  async function createOrder(e) {
    e.preventDefault();
    if (!claims.superAdmin || !orderForm.customerUid) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const customer = customers.find(item => item.uid === orderForm.customerUid);
      if (!customer) throw new Error("Select a registered customer.");
      const amount = Number(orderForm.amount);
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Enter a valid order amount.");
      const orderNumber = "MFO-" + Date.now().toString().slice(-9);
      const payload = { orderNumber, customerUid: customer.uid, customerName: customer.displayName || "", customerEmail: customer.email || "", item: orderForm.item.trim(), description: orderForm.description.trim(), amount, currency: "NGN", dueDate: orderForm.dueDate || "", status: "received", paymentStatus: "unpaid", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user.uid };
      await addDoc(collection(db, "orders"), payload);
      setOrderForm({ customerUid: "", item: "", description: "", amount: "", dueDate: "" });
      setMessage("Order " + orderNumber + " created successfully.");
      await loadOrders();
    } catch (err) { setError(err.message || "Could not create the order."); }
    finally { setBusy(false); }
  }

  async function submitCustomerOrder(e) {
    e.preventDefault();
    if (!user || claims.superAdmin || claims.staffRole) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const item = customerOrderForm.item.trim();
      if (!item) throw new Error("Describe the garment or service you want.");
      const quantity = Number(customerOrderForm.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new Error("Quantity must be a whole number between 1 and 50.");
      const orderNumber = "MFO-REQ-" + Date.now().toString().slice(-8);
      const description = ["Category: " + customerOrderForm.category, "Fabric preference: " + (customerOrderForm.fabric.trim() || "To be discussed"), "Colour: " + (customerOrderForm.colour.trim() || "To be discussed"), "Quantity: " + quantity, "Measurement: " + customerOrderForm.measurementMethod, "Preferred completion date: " + (customerOrderForm.preferredDate || "Not specified"), "Delivery: " + customerOrderForm.deliveryMethod, "Special instructions: " + (customerOrderForm.instructions.trim() || "None")].join("\\n");
      await addDoc(collection(db, "orders"), { customerUid: user.uid, customerName: user.displayName || profileForm.displayName || "", customerEmail: user.email || "", orderNumber, item, description, category: customerOrderForm.category, fabric: customerOrderForm.fabric.trim(), colour: customerOrderForm.colour.trim(), quantity, measurementMethod: customerOrderForm.measurementMethod, preferredDate: customerOrderForm.preferredDate, deliveryMethod: customerOrderForm.deliveryMethod, instructions: customerOrderForm.instructions.trim(), status: "received", paymentStatus: "unquoted", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      setCustomerOrderForm({ category: "Men’s clothing", item: "", fabric: "", colour: "", quantity: "1", instructions: "", measurementMethod: "I need a measurement appointment", preferredDate: "", deliveryMethod: "Collection at the studio" });
      setMessage("Your request " + orderNumber + " has been submitted. The team must review it and prepare a quotation; no price or completion date is confirmed yet.");
      await loadMyOrders();
    } catch (err) { setError(err.message || "Could not submit your order request."); }
    finally { setBusy(false); }
  }

  async function assignOrderDesigner(order) {
    if (!claims.superAdmin || !order?.id) return;
    const designerUid = String(orderDesignerEdits[order.id] ?? order.assignedDesignerUid ?? "").trim();
    const designer = staffMembers.find(member => member.uid === designerUid && member.role === "tailor");
    if (designerUid && !designer) { setError("Choose an active Fashion Designer / Tailor from the staff directory."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "orders", order.id), {
        assignedDesignerUid: designerUid,
        assignedDesignerName: designer ? (designer.displayName || designer.name || designer.email || designer.uid) : "",
        updatedAt: serverTimestamp()
      });
      await recordAuditEvent({ user, claims, action: "order_assigned", entityType: "order", entityId: order.id, summary: "Assigned order " + (order.orderNumber || order.id) + " to " + (designer?.displayName || designer?.email || designerUid || "no designer") + "." });
      setOrderDesignerEdits(current => ({ ...current, [order.id]: designerUid }));
      setMessage(designer ? "Order assigned to " + (designer.email || designer.uid) + "." : "Order designer assignment cleared.");
      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not assign this order to the designer.");
    } finally {
      setBusy(false);
    }
  }

  async function updateOrder(id, changes) {
    if (!id || (!claims.superAdmin && !( ["manager", "sales", "tailor"].includes(claims.staffRole) && Object.keys(changes).every(key => ["status"].includes(key))))) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const current = orders.find(item => item.id === id);
      if (changes.status && changes.status !== current?.status && QC_GATED_STATUSES.includes(changes.status)) {
        const approval = await getDoc(doc(db, "qualityApprovals", id));
        if (!approval.exists()) throw new Error("Quality inspection approval is required before this order can be marked \"" + productionStageLabel(changes.status) + "\". Record an approved inspection in Quality Control first.");
      }
      if (Object.prototype.hasOwnProperty.call(changes, "dueDate") && changes.dueDate) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(changes.dueDate) || Number.isNaN(Date.parse(changes.dueDate + "T00:00:00"))) {
          throw new Error("Enter a valid expected delivery date.");
        }
      }
      const batch = writeBatch(db);
      batch.update(doc(db, "orders", id), { ...changes, updatedAt: serverTimestamp() });
      let stageNote = "";
      if (Object.prototype.hasOwnProperty.call(changes, "dueDate") && current?.dueDate !== changes.dueDate) {
        const hasDate = !!changes.dueDate;
        const dateLabel = hasDate ? new Date(changes.dueDate + "T00:00:00").toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" }) : "";
        const notificationRef = doc(collection(db, "notifications"));
        batch.set(notificationRef, {
          customerUid: current.customerUid,
          orderId: id,
          orderNumber: current.orderNumber || id,
          type: "delivery_date_update",
          title: hasDate ? "Expected delivery date updated" : "Expected delivery date removed",
          message: hasDate ? "The current expected delivery date for your order is " + dateLabel + ". Please note that this is an estimate and may change if the team contacts you." : "The expected delivery date for your order has been withdrawn. Please contact the team for an updated schedule.",
          dueDate: changes.dueDate || "",
          createdAt: serverTimestamp(),
          readAt: null
        });
      }
      if (Object.prototype.hasOwnProperty.call(changes, "status") && current?.status !== changes.status) {
        stageNote = (window.prompt("Optional customer-visible production update for this stage") || "").trim().slice(0, 500);
        const eventRef = doc(collection(db, "orders", id, "events"));
        batch.set(eventRef, {
          fromStatus: current?.status || "received",
          toStatus: changes.status,
          stageLabel: productionStageLabel(changes.status),
          stageNote,
          changedByUid: user.uid,
          changedByName: user.displayName || user.email || "Production team",
          createdAt: serverTimestamp()
        });
        const notificationRef = doc(collection(db, "notifications"));
        batch.set(notificationRef, {
          customerUid: current.customerUid,
          orderId: id,
          orderNumber: current.orderNumber || id,
          type: "production_update",
          title: "Your order has moved to " + productionStageLabel(changes.status),
          message: stageNote || "The production team updated your order status.",
          stage: changes.status,
          stageLabel: productionStageLabel(changes.status),
          createdAt: serverTimestamp(),
          readAt: null
        });
      }
      await batch.commit();
      await recordAuditEvent({ user, claims, action: Object.prototype.hasOwnProperty.call(changes, "status") ? "order_production_updated" : "order_delivery_date_updated", entityType: "order", entityId: id, summary: "Updated order " + (current?.orderNumber || id) + (changes.status ? " production stage to " + productionStageLabel(changes.status) : changes.dueDate ? " expected delivery date to " + changes.dueDate : ".") });
      setOrders(items => items.map(item => item.id === id ? {
        ...item, ...changes,
        events: Object.prototype.hasOwnProperty.call(changes, "status") && current?.status !== changes.status
          ? [...(item.events || []), { fromStatus: current?.status || "received", toStatus: changes.status, stageLabel: productionStageLabel(changes.status), stageNote, changedByName: user.displayName || user.email || "Production team", createdAt: { toDate: () => new Date() } }]
          : item.events
      } : item));
      setMessage("Order updated successfully.");
    } catch (err) { setError(err.message || "Could not update the order."); }
    finally { setBusy(false); }
  }

  function quotationItemsFor(order) {
    if (Array.isArray(order?.quotationItems) && order.quotationItems.length === QUOTE_LINE_ITEMS.length) return QUOTE_LINE_ITEMS.map((label,index)=>({label,amount:Number(order.quotationItems[index]?.amount||0)}));
    return QUOTE_LINE_ITEMS.map((label,index)=>({label,amount:index===0?Number(order?.amount||0):0}));
  }
  function updateQuotationLine(order,index,value) {
    const current=quoteEdits[order.id]?.items || quotationItemsFor(order).map(line=>String(line.amount||""));
    const next=[...current]; next[index]=value;
    setQuoteEdits(state=>({...state,[order.id]:{...state[order.id],items:next}}));
  }
  async function sendOrderQuotation(order) {
    if (!canManageCRM || !order?.id) return;
    const edit = quoteEdits[order.id] || {};
    const draftItems = edit.items || quotationItemsFor(order).map(line=>String(line.amount||""));
    const quotationItems = QUOTE_LINE_ITEMS.map((label,index)=>({label,amount:Number(draftItems[index]||0)}));
    if (quotationItems.some(line=>!Number.isFinite(line.amount)||line.amount<0)) { setError("Enter valid non-negative amounts for every quotation line."); return; }
    const grossSum = quotationItems.reduce((sum,line)=>sum+line.amount,0);
    const quoteDiscount = Math.max(0, Number(edit.discount ?? order.quoteDiscount ?? 0));
    if (!Number.isFinite(quoteDiscount) || quoteDiscount < 0 || quoteDiscount >= grossSum) { setError("Discount must be non-negative and lower than the subtotal."); return; }
    const amount = Number((grossSum - quoteDiscount).toFixed(2));
    if (amount <= 0) { setError("Enter at least one quotation amount greater than zero."); return; }
    const defaultPct = Number(businessConfig.businessRules?.defaultDepositPercent ?? 50);
    const depositRaw = edit.depositRequired ?? (order.depositRequired != null ? String(order.depositRequired) : String(Math.round((amount * defaultPct) / 100)));
    const depositRequired = Math.max(0, Math.min(amount, Number(depositRaw || 0)));
    const paymentDeadline = String(edit.paymentDeadline ?? order.paymentDeadline ?? "").trim().slice(0, 40);
    const termsNote = String(edit.termsNote ?? order.termsNote ?? "").trim().slice(0, 600);
    setBusy(true); setError(""); setMessage("");
    try {
      const orderRef = doc(db, "orders", order.id);
      const noticeRef = doc(collection(db, "notifications"));
      const patch = {
        amount, quotationItems, quotationNote: (edit.note ?? order.quotationNote ?? "").trim(),
        quoteDiscount, depositRequired, paymentDeadline, termsNote,
        quotationStatus: "sent", quotationSentAt: serverTimestamp(),
        paymentStatus: "awaiting_customer_approval", updatedAt: serverTimestamp()
      };
      await runTransaction(db, async transaction => {
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new Error("This order no longer exists.");
        if (orderSnap.data().customerUid !== order.customerUid) throw new Error("The order customer changed. Refresh and try again.");
        transaction.update(orderRef, patch);
        transaction.set(noticeRef, {
          customerUid: orderSnap.data().customerUid, orderId: order.id,
          type: "quotation_update", quotationStatus: "sent",
          title: "Your quotation is ready for review",
          message: "A quotation has been prepared for your order. Sign in to review the itemised amount and accept or decline it.",
          createdAt: serverTimestamp(), readAt: null
        });
      });
      await recordAuditEvent({ user, claims, action: "quotation_sent", entityType: "order", entityId: order.id, summary: `Sent quotation of ${sym}${amount.toLocaleString("en-NG")} for order ${order.orderNumber || order.id}.` });
      setOrders(items => items.map(item => item.id === order.id ? { ...item, ...patch, quotationSentAt: new Date() } : item));
      setMessage("Quotation sent to the customer for approval.");
    } catch (err) { setError(err.message || "Could not send the quotation."); }
    finally { setBusy(false); }
  }

  async function respondToQuotation(order, decision) {
    if (!user || !order?.id || order.customerUid !== user.uid || order.quotationStatus !== "sent" || !["accepted", "declined"].includes(decision)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const orderRef = doc(db, "orders", order.id);
      const noticeRef = doc(collection(db, "notifications"));
      await runTransaction(db, async transaction => {
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists() || orderSnap.data().customerUid !== user.uid || orderSnap.data().quotationStatus !== "sent") {
          throw new Error("This quotation is no longer awaiting your response. Refresh the order.");
        }
        transaction.update(orderRef, { quotationStatus: decision, updatedAt: serverTimestamp() });
        transaction.set(noticeRef, {
          customerUid: user.uid, orderId: order.id,
          type: "quotation_update", quotationStatus: decision,
          title: decision === "accepted" ? "Quotation acceptance recorded" : "Quotation response recorded",
          message: decision === "accepted" ? "Your acceptance has been saved. The team can now proceed with deposit and production arrangements." : "Your decision to decline the quotation has been saved. The team can follow up with you.",
          createdAt: serverTimestamp(), readAt: null
        });
      });
      setMyOrders(items => items.map(item => item.id === order.id ? { ...item, quotationStatus: decision } : item));
      setMessage(decision === "accepted" ? "You accepted the quotation. The team can now confirm the deposit and production arrangements." : "You declined the quotation. The team will contact you to discuss next steps.");
    } catch (err) { setError(err.message || "Could not submit your quotation response."); }
    finally { setBusy(false); }
  }

  async function loadSupportTickets() {
    if (!user) return;
    setSupportLoading(true);
    try {
      const source = canManageSupport
        ? collection(db, "supportTickets")
        : query(collection(db, "supportTickets"), where("customerUid", "==", user.uid));
      const snapshot = await getDocs(source);
      setSupportTickets(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
        .sort((a,b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load support requests."); }
    finally { setSupportLoading(false); }
  }

  async function submitSupportTicket(e) {
    e.preventDefault();
    if (!user || canManageSupport) return;
    const subject = supportForm.subject.trim();
    const body = supportForm.message.trim();
    if (subject.length < 4 || body.length < 10) { setError("Enter a clear subject and a message of at least 10 characters."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await addDoc(collection(db, "supportTickets"), {
        customerUid: user.uid, customerName: user.displayName || profileForm.displayName || "",
        customerEmail: user.email || "", category: supportForm.category, subject,
        message: body, status: "open", staffReply: "", createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setSupportForm({ category: "Order enquiry", subject: "", message: "" });
      setMessage("Your support request has been sent. Keep its reference in this dashboard and check back for a reply.");
      await loadSupportTickets();
    } catch (err) { setError(err.message || "Could not submit your support request."); }
    finally { setBusy(false); }
  }

  async function replyToSupportTicket(ticket) {
    if (!canManageSupport || !ticket?.id) return;
    const reply = (window.prompt("Write a reply visible to this customer:", ticket.staffReply || "") || "").trim();
    if (!reply) return;
    if (reply.length > 2000) { setError("The reply must be 2,000 characters or fewer."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const nextStatus = ticket.status === "closed" ? "closed" : "in_progress";
      const batch = writeBatch(db);
      batch.update(doc(db, "supportTickets", ticket.id), {
        staffReply: reply, status: nextStatus,
        repliedBy: user.uid, repliedAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      const noticeRef = doc(collection(db, "notifications"));
      batch.set(noticeRef, {
        customerUid: ticket.customerUid,
        supportTicketId: ticket.id,
        type: "support_update",
        supportStatus: nextStatus,
        title: "The team has replied to your support request",
        message: "A response is available for your request: " + ticket.subject.slice(0, 180),
        createdAt: serverTimestamp(),
        readAt: null
      });
      await batch.commit();
      setMessage("Your reply has been saved and the customer has been notified.");
      await loadSupportTickets();
    } catch (err) { setError(err.message || "Could not save the support reply."); }
    finally { setBusy(false); }
  }

  async function updateSupportStatus(ticket, status) {
    if (!canManageSupport || !ticket?.id || !["open","in_progress","closed"].includes(status)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "supportTickets", ticket.id), { status, updatedAt: serverTimestamp(), statusUpdatedBy: user.uid });
      const noticeRef = doc(collection(db, "notifications"));
      batch.set(noticeRef, {
        customerUid: ticket.customerUid,
        supportTicketId: ticket.id,
        type: "support_update",
        supportStatus: status,
        title: "Your support request status has changed",
        message: `Your request "${ticket.subject.slice(0, 180)}" is now ${status.replaceAll("_", " ")}.`,
        createdAt: serverTimestamp(),
        readAt: null
      });
      await batch.commit();
      setSupportTickets(items => items.map(item => item.id === ticket.id ? { ...item, status } : item));
      setMessage("Support request status updated and the customer has been notified.");
    } catch (err) { setError(err.message || "Could not update support request."); }
    finally { setBusy(false); }
  }

  async function loadAppointments() {
    if (!user) return;
    setAppointmentsLoading(true); setError("");
    try {
      const source = claims.superAdmin || ["manager", "sales", "institute"].includes(claims.staffRole) ? collection(db, "appointments") : claims.staffRole === "tailor" ? query(collection(db, "appointments"), where("assignedDesignerUid", "==", user.uid)) : query(collection(db, "appointments"), where("customerUid", "==", user.uid));
      const snapshot = await getDocs(source);
      setAppointments(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.appointmentDate || "").localeCompare(b.appointmentDate || "")));
    } catch (err) { setError(err.message || "Could not load appointments."); }
    finally { setAppointmentsLoading(false); }
  }

  function hasConfirmedAppointmentConflict(date, time, excludeId = "") {
    return appointments.some(item =>
      item.id !== excludeId &&
      item.status === "confirmed" &&
      item.appointmentDate === date &&
      item.appointmentTime === time
    );
  }

  async function bookAppointment(e) {
    e.preventDefault();
    const appointmentDate = appointmentForm.appointmentDate;
    const appointmentTime = appointmentForm.appointmentTime;
    const parsedDate = new Date(appointmentDate + "T12:00:00");
    const timeMatch = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appointmentTime);
    if (!appointmentDate || !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)
      || !Number.isFinite(parsedDate.getTime()) || localDateString(parsedDate) !== appointmentDate
      || appointmentDate < localDateString()) {
      setError("Choose a valid appointment date today or later.");
      return;
    }
    if (!timeMatch) {
      setError("Choose a valid appointment time.");
      return;
    }
    if (appointmentForm.purpose.trim().length > 1000) {
      setError("Additional appointment details must be 1,000 characters or fewer.");
      return;
    }
    if (hasConfirmedAppointmentConflict(appointmentDate, appointmentTime)) {
      setError("That date and time already has a confirmed appointment. Please choose another slot or contact the team.");
      return;
    }
    if (!user) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await addDoc(collection(db, "appointments"), {
        customerUid: user.uid, customerName: user.displayName || "", customerEmail: user.email || "",
        service: appointmentForm.service, appointmentDate: appointmentForm.appointmentDate,
        appointmentTime: appointmentForm.appointmentTime, purpose: appointmentForm.purpose.trim(),
        status: "pending", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      setAppointmentForm({ service: businessConfig.appointmentTypes[0], appointmentDate: "", appointmentTime: "", purpose: "" });
      setMessage("Appointment request submitted. The team will confirm your booking.");
      await loadAppointments();
    } catch (err) { setError(err.message || "Could not submit appointment request."); }
    finally { setBusy(false); }
  }

  async function cancelMyAppointment(item) {
    if (!user || !item?.id || item.customerUid !== user.uid || !["pending", "alternative_proposed"].includes(item.status || "pending")) return;
    if (!window.confirm("Cancel this appointment request? This cannot be undone.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "appointments", item.id), { status: "cancelled", updatedAt: serverTimestamp() });
      setAppointments(rows => rows.map(row => row.id === item.id ? { ...row, status: "cancelled" } : row));
      setMessage("Your appointment request has been cancelled.");
    } catch (err) { setError(err.message || "Could not cancel this appointment. Please contact the team."); }
    finally { setBusy(false); }
  }

  function appointmentSlotId(date, time) {
    return String(date || "").trim() + "_" + String(time || "").trim();
  }

  // Previous releases removed punctuation from slot IDs. Keep this legacy key
  // only for migration/cleanup so old confirmed bookings cannot leave stale locks.
  function legacyAppointmentSlotId(date, time) {
    return String(date || "").replace(/[^0-9-]/g, "") + "_" + String(time || "").replace(/[^0-9]/g, "");
  }

  async function reserveAppointmentSlot(transaction, item, date, time) {
    const slotRef = doc(db, "appointmentSlots", appointmentSlotId(date, time));
    const slotSnapshot = await transaction.get(slotRef);
    if (slotSnapshot.exists() && slotSnapshot.data().appointmentId !== item.id) {
      throw new Error("That appointment time has already been reserved. Please choose another date or time.");
    }
    transaction.set(slotRef, { appointmentId: item.id, appointmentDate: date, appointmentTime: time, updatedAt: serverTimestamp() });
  }

  async function updateAppointment(id, status) {
    if (!claims.superAdmin || !id) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await runTransaction(db, async transaction => {
        const appointmentRef = doc(db, "appointments", id);
        const snapshot = await transaction.get(appointmentRef);
        if (!snapshot.exists()) throw new Error("This appointment no longer exists.");
        const item = { id, ...snapshot.data() };
        const oldSlotRefs = item.status === "confirmed" && item.appointmentDate && item.appointmentTime
          ? [...new Set([appointmentSlotId(item.appointmentDate, item.appointmentTime), legacyAppointmentSlotId(item.appointmentDate, item.appointmentTime)])].map(slotId => doc(db, "appointmentSlots", slotId))
          : [];
        const oldSlots = await Promise.all(oldSlotRefs.map(ref => transaction.get(ref)));
        if (status === "confirmed") {
          if (["Delivery", "Collection"].includes(item.service)) {
            if (!item.orderId) throw new Error("Link this delivery or collection appointment to the customer's order before confirming it.");
          } else {
            await ensureDesignerAvailability(transaction, item, item.appointmentDate, item.appointmentTime);
          }
          await reserveAppointmentSlot(transaction, item, item.appointmentDate, item.appointmentTime);
        } else {
          oldSlots.forEach((slot, index) => {
            if (slot.exists() && slot.data().appointmentId === id) transaction.delete(oldSlotRefs[index]);
          });
        }
        transaction.update(appointmentRef, { status, updatedAt: serverTimestamp() });
        if (["confirmed", "alternative_proposed", "completed", "cancelled"].includes(status)) {
          const notificationRef = doc(collection(db, "notifications"));
          transaction.set(notificationRef, {
            customerUid: item.customerUid,
            appointmentId: id,
            type: "appointment_update",
            appointmentStatus: status,
            title: status === "confirmed" ? "Your appointment is confirmed" : status === "completed" ? "Your appointment has been completed" : status === "alternative_proposed" ? "An alternative appointment has been proposed" : "Your appointment has been cancelled",
            message: status === "confirmed" ? "Your appointment date and time are confirmed. View My Appointments for the details." : status === "completed" ? "Your appointment has been marked as completed." : status === "cancelled" ? "The team cancelled this appointment. Please contact us if you need another time." : "Please review the proposed appointment details in My Appointments.",
            createdAt: serverTimestamp(),
            readAt: null
          });
        }
      });
      await recordAuditEvent({ user, claims, action: "appointment_status_updated", entityType: "appointment", entityId: id, summary: "Appointment status changed to " + status + "." });
      setAppointments(items => items.map(item => item.id === id ? { ...item, status } : item));
      setMessage(status === "confirmed" ? "Appointment confirmed and its date/time slot has been reserved." : "Appointment status updated.");
    } catch (err) { setError(err.message || "Could not update appointment."); }
    finally { setBusy(false); }
  }

  function designerAvailabilityDraft(member) {
    return designerAvailabilityEdits[member.uid] || { days: member.availabilityDays || [], start: member.availabilityStart || "", end: member.availabilityEnd || "" };
  }

  async function saveDesignerAvailability(member) {
    if (!claims.superAdmin || member?.role !== "tailor") return;
    const draft = designerAvailabilityDraft(member);
    const days = [...new Set(draft.days || [])].filter(day => Number.isInteger(day) && day >= 0 && day <= 6).sort();
    if (!days.length || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.end) || draft.end <= draft.start) {
      setError("Set at least one working day and a valid start/end time for this designer. End time must be later than start time.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "roles", member.uid), { availabilityDays: days, availabilityStart: draft.start, availabilityEnd: draft.end, availabilityUpdatedAt: serverTimestamp() });
      await recordAuditEvent({ user, claims, action: "designer_availability_updated", entityType: "designerAvailability", entityId: member.uid, summary: "Updated working days and hours for Tailor " + (member.displayName || member.email || member.uid) + "." });
      setStaffMembers(rows => rows.map(row => row.uid === member.uid ? { ...row, availabilityDays: days, availabilityStart: draft.start, availabilityEnd: draft.end, availabilityUpdatedAt: new Date() } : row));
      setMessage("Designer working days and hours saved.");
    } catch (err) { setError(err.message || "Could not save designer availability."); }
    finally { setBusy(false); }
  }

  async function ensureDesignerAvailability(transaction, item, date, time) {
    if (!item.assignedDesignerUid) throw new Error("Assign a designer before confirming this appointment.");
    const roleSnapshot = await transaction.get(doc(db, "roles", item.assignedDesignerUid));
    if (!roleSnapshot.exists() || roleSnapshot.data().role !== "tailor") throw new Error("The assigned designer is no longer an active Tailor. Reassign the appointment.");
    const availability = roleSnapshot.data();
    if (!Array.isArray(availability.availabilityDays) || !availability.availabilityDays.length || !availability.availabilityStart || !availability.availabilityEnd) throw new Error("The assigned designer has no working schedule. Configure their availability in Staff Directory first.");
    const weekday = new Date(date + "T12:00:00Z").getUTCDay();
    if (!availability.availabilityDays.includes(weekday) || time < availability.availabilityStart || time >= availability.availabilityEnd) throw new Error("The selected appointment time falls outside the assigned designer's working days or hours. Propose another time or reassign the designer.");
  }

  async function saveAppointmentAssignment(item) {
    if (!claims.superAdmin || !item?.id) return;
    const edit = appointmentAssignmentEdits[item.id] || {};
    const designerUid = edit.designerUid ?? item.assignedDesignerUid ?? "";
    const orderId = edit.orderId ?? item.orderId ?? "";
    const designer = staffMembers.find(member => member.uid === designerUid && member.role === "tailor");
    const linkedOrder = orders.find(order => order.id === orderId && order.customerUid === item.customerUid);
    if (designerUid && !designer) { setError("Choose an active Production / Tailor staff member."); return; }
    if (orderId && !linkedOrder) { setError("Choose an order belonging to this appointment's customer."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const patch = {
        assignedDesignerUid: designer?.uid || "",
        assignedDesignerName: designer?.displayName || designer?.name || designer?.email || "",
        orderId: linkedOrder?.id || "",
        orderNumber: linkedOrder?.orderNumber || linkedOrder?.id || "",
        updatedAt: serverTimestamp()
      };
      const batch = writeBatch(db);
      batch.update(doc(db, "appointments", item.id), patch);
      const notificationRef = doc(collection(db, "notifications"));
      const details = [
        designer ? "Designer: " + patch.assignedDesignerName : "No designer currently assigned",
        linkedOrder ? "Order: " + patch.orderNumber : "No order linked"
      ].join(". ");
      batch.set(notificationRef, {
        customerUid: item.customerUid,
        appointmentId: item.id,
        type: "appointment_assignment",
        title: "Your appointment details have been updated",
        message: details,
        createdAt: serverTimestamp(),
        readAt: null
      });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "appointment_assignment_updated", entityType: "appointment", entityId: item.id, summary: "Updated appointment designer and linked customer order." });
      setAppointments(rows => rows.map(row => row.id === item.id ? { ...row, ...patch, updatedAt: new Date() } : row));
      setMessage("Appointment assignment and order link saved. The customer has been notified.");
    } catch (err) { setError(err.message || "Could not save the appointment assignment."); }
    finally { setBusy(false); }
  }

  async function reconcileConfirmedAppointmentSlots() {
    if (!claims.superAdmin) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const snapshot = await getDocs(collection(db, "appointments"));
      const confirmed = snapshot.docs.map(item => ({ id: item.id, ...item.data() })).filter(item => item.status === "confirmed" && item.appointmentDate && item.appointmentTime);
      let reserved = 0;
      const conflicts = [];
      for (const item of confirmed) {
        try {
          await runTransaction(db, async transaction => {
            const appointmentRef = doc(db, "appointments", item.id);
            const slotRef = doc(db, "appointmentSlots", appointmentSlotId(item.appointmentDate, item.appointmentTime));
            const legacySlotRef = doc(db, "appointmentSlots", legacyAppointmentSlotId(item.appointmentDate, item.appointmentTime));
            const [current, slot, legacySlot] = await Promise.all([
              transaction.get(appointmentRef), transaction.get(slotRef),
              legacySlotRef.path === slotRef.path ? Promise.resolve(null) : transaction.get(legacySlotRef)
            ]);
            if (!current.exists() || current.data().status !== "confirmed") return;
            if (slot.exists() && slot.data().appointmentId !== item.id) throw new Error("Slot already belongs to another confirmed appointment.");
            if (legacySlot?.exists() && legacySlot.data().appointmentId !== item.id) throw new Error("Legacy slot is occupied by another confirmed appointment.");
            transaction.set(slotRef, { appointmentId: item.id, appointmentDate: item.appointmentDate, appointmentTime: item.appointmentTime, updatedAt: serverTimestamp() });
            if (legacySlot?.exists() && legacySlot.data().appointmentId === item.id) transaction.delete(legacySlotRef);
            reserved++;
          });
        } catch (err) {
          conflicts.push(item.appointmentDate + " " + item.appointmentTime + " (" + (item.customerName || item.id) + ")");
        }
      }
      const slotSnapshot = await getDocs(collection(db, "appointmentSlots"));
      const legacySlots = slotSnapshot.docs.filter(slot => Object.prototype.hasOwnProperty.call(slot.data(), "customerUid"));
      for (let offset = 0; offset < legacySlots.length; offset += 450) {
        const migrationBatch = writeBatch(db);
        legacySlots.slice(offset, offset + 450).forEach(slot => {
          const safeSlotData = { ...slot.data() };
          delete safeSlotData.customerUid;
          migrationBatch.set(slot.ref, safeSlotData);
        });
        await migrationBatch.commit();
      }
      await loadAppointments();
      setMessage("Slot reconciliation complete: " + reserved + " confirmed booking(s) protected; " + legacySlots.length + " legacy slot record(s) secured; " + conflicts.length + " conflict(s) need manual review." + (conflicts.length ? " " + conflicts.slice(0, 5).join("; ") : ""));
    } catch (err) { setError(err.message || "Could not reconcile confirmed appointment slots."); }
    finally { setBusy(false); }
  }

  async function proposeAppointmentAlternative(item) {
    if (!claims.superAdmin || !item?.id) return;
    const edit = appointmentEdits[item.id] || {};
    if (!edit.proposedDate || !edit.proposedTime) { setError("Enter both an alternative date and time."); return; }
    if (edit.proposedDate < localDateString()) { setError("An alternative appointment date cannot be in the past."); return; }
    if (hasConfirmedAppointmentConflict(edit.proposedDate, edit.proposedTime, item.id)) {
      setError("That proposed slot already has another confirmed appointment. Choose a different date or time.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const patch = { status: "alternative_proposed", proposedDate: edit.proposedDate, proposedTime: edit.proposedTime, adminMessage: (edit.adminMessage || "").trim(), updatedAt: serverTimestamp() };
      await runTransaction(db, async transaction => {
        const appointmentRef = doc(db, "appointments", item.id);
        const currentSnapshot = await transaction.get(appointmentRef);
        if (!currentSnapshot.exists()) throw new Error("This appointment no longer exists.");
        const current = currentSnapshot.data();
        if (!["pending", "confirmed", "alternative_proposed"].includes(current.status || "pending")) throw new Error("Only pending or confirmed appointments can receive an alternative proposal.");
        if (current.status === "confirmed" && current.appointmentDate && current.appointmentTime) {
          const oldSlotIds = [...new Set([
            appointmentSlotId(current.appointmentDate, current.appointmentTime),
            legacyAppointmentSlotId(current.appointmentDate, current.appointmentTime)
          ])];
          const oldSlotRefs = oldSlotIds.map(slotId => doc(db, "appointmentSlots", slotId));
          const oldSlots = await Promise.all(oldSlotRefs.map(ref => transaction.get(ref)));
          oldSlots.forEach((slot, index) => {
            if (slot.exists() && slot.data().appointmentId === item.id) transaction.delete(oldSlotRefs[index]);
          });
        }
        transaction.update(appointmentRef, patch);
        const notificationRef = doc(collection(db, "notifications"));
        transaction.set(notificationRef, {
          customerUid: item.customerUid,
          appointmentId: item.id,
          type: "appointment_update",
          appointmentStatus: "alternative_proposed",
          title: "An alternative appointment time has been proposed",
          message: (patch.adminMessage || "Please review and accept or discuss the proposed appointment time in My Appointments.").slice(0, 500),
          createdAt: serverTimestamp(),
          readAt: null
        });
      });
      setAppointments(items => items.map(row => row.id === item.id ? { ...row, ...patch, updatedAt: new Date() } : row));
      setMessage("Alternative appointment proposed. The customer must accept it before it is treated as confirmed.");
    } catch (err) { setError(err.message || "Could not propose an alternative appointment."); }
    finally { setBusy(false); }
  }

  async function acceptAppointmentAlternative(item) {
    if (!user || !item?.id || item.customerUid !== user.uid || item.status !== "alternative_proposed") return;
    if (hasConfirmedAppointmentConflict(item.proposedDate, item.proposedTime, item.id)) {
      setError("That proposed slot is no longer available because another appointment has been confirmed. Please contact the team for another time.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      await runTransaction(db, async transaction => {
        const appointmentRef = doc(db, "appointments", item.id);
        const currentSnapshot = await transaction.get(appointmentRef);
        if (!currentSnapshot.exists()) throw new Error("This appointment no longer exists.");
        const current = { id: item.id, ...currentSnapshot.data() };
        if (current.customerUid !== user.uid || current.status !== "alternative_proposed") throw new Error("This appointment proposal is no longer available.");
        if (["Delivery", "Collection"].includes(current.service)) {
          if (!current.orderId) throw new Error("The team must link this delivery or collection appointment to your order before you can accept it.");
        } else {
          await ensureDesignerAvailability(transaction, current, current.proposedDate, current.proposedTime);
        }
        await reserveAppointmentSlot(transaction, current, current.proposedDate, current.proposedTime);
        transaction.update(appointmentRef, { appointmentDate: current.proposedDate, appointmentTime: current.proposedTime, status: "confirmed", updatedAt: serverTimestamp() });
      });
      setAppointments(items => items.map(row => row.id === item.id ? { ...row, appointmentDate: item.proposedDate, appointmentTime: item.proposedTime, status: "confirmed" } : row));
      setMessage("You accepted the proposed appointment time.");
    } catch (err) { setError(err.code === "permission-denied" ? "That time may already be reserved. Please choose another time or contact the team." : err.message || "Could not accept the proposed appointment."); }
    finally { setBusy(false); }
  }

  async function loadPayments() {
    if (!user) return;
    if (claims.staffRole && claims.staffRole !== "finance" && !claims.superAdmin) { setPayments([]); return; }
    try {
      const source = claims.superAdmin || claims.staffRole === "finance" ? collection(db, "payments") : query(collection(db, "payments"), where("customerUid", "==", user.uid));
      const snapshot = await getDocs(source);
      setPayments(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load payment history."); }
  }

  async function loadCompanyProfile() {
    try {
      const snapshot = await getDoc(doc(db, "publicSettings", "siteProfile"));
      if (!snapshot.exists()) return;
      const data = snapshot.data();
      setCompanyProfileDraft(current => ({
        companyName: data.companyName || current.companyName, phone: data.phone || current.phone,
        whatsapp: data.whatsapp || current.whatsapp, email: data.email || current.email,
        address: data.address || current.address, openingHours: data.openingHours || current.openingHours,
        mission: data.mission || current.mission, vision: data.vision || current.vision, businessScope: data.businessScope || current.businessScope,
        companyHistory: data.companyHistory || current.companyHistory || "",
        coreValues: data.coreValues || current.coreValues || "",
        brandPhilosophy: data.brandPhilosophy || current.brandPhilosophy || "",
        fashionExpertise: data.fashionExpertise || current.fashionExpertise || "",
        leadershipInfo: data.leadershipInfo || current.leadershipInfo || "",
        trainingOverview: data.trainingOverview || current.trainingOverview || ""
      }));
    } catch (err) { setError(err.message || "Could not load company profile settings."); }
  }

  async function saveCompanyProfile(e) {
    e.preventDefault();
    if (!claims.superAdmin) return;
    const next = Object.fromEntries(Object.entries(companyProfileDraft).map(([key,value]) => [key,String(value || "").trim()]));
    if (!next.companyName || !next.phone || !next.email || !next.address) { setError("Company name, phone, email and address are required."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) { setError("Enter a valid company email address."); return; }
    if (next.whatsapp && !/^\+?[0-9\s()-]{8,40}$/.test(next.whatsapp)) { setError("Enter a valid WhatsApp number."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await setDoc(doc(db, "publicSettings", "siteProfile"), { ...next, updatedAt: serverTimestamp(), updatedBy: user.uid });
      await recordAuditEvent({ user, claims, action: "company_profile_updated", entityType: "companyProfile", entityId: "siteProfile", summary: "Updated the public company profile and contact information." });
      setMessage("Public company profile settings have been saved.");
    } catch (err) { setError(err.message || "Could not save company profile settings."); }
    finally { setBusy(false); }
  }

  async function loadPaymentInstructions() {
    if (!user) return;
    try {
      const snapshot = await getDoc(doc(db, "publicSettings", "paymentInstructions"));
      const data = snapshot.exists() ? snapshot.data() : {};
      const fallbackAccounts = [
        { bankName: "Loma Bank", accountName: "", accountNumber: "0061030714" },
        { bankName: "FCMB", accountName: "", accountNumber: "2209515029" }
      ];
      const accounts = Array.isArray(data.accounts)
        ? data.accounts.map(item => ({ bankName: String(item.bankName || ""), accountName: String(item.accountName || ""), accountNumber: String(item.accountNumber || "") }))
        : data.accountNumber
          ? [{ bankName: String(data.bankName || ""), accountName: String(data.accountName || ""), accountNumber: String(data.accountNumber || "") }]
          : fallbackAccounts;
      const safe = {
        accounts,
        instructions: data.instructions || "Please confirm the registered account name with MR FOP FASHIONS before making a transfer.",
        bankName: data.bankName || "", accountName: data.accountName || "", accountNumber: data.accountNumber || ""
      };
      setPaymentInstructions(safe);
      setPaymentInstructionsDraft(safe);
    } catch (err) { setError(err.message || "Could not load payment instructions."); }
  }

  async function savePaymentInstructions(e) {
    e.preventDefault();
    if (!claims.superAdmin) return;
    const accounts = (paymentInstructionsDraft.accounts || []).map(item => ({
      bankName: String(item.bankName || "").trim(),
      accountName: String(item.accountName || "").trim(),
      accountNumber: String(item.accountNumber || "").replace(/\D/g, "").slice(0, 10)
    }));
    const next = {
      accounts,
      instructions: paymentInstructionsDraft.instructions.trim()
    };
    if (accounts.some(item => item.accountNumber && !/^\d{10}$/.test(item.accountNumber))) { setError("Each bank account number must contain exactly 10 digits."); return; }
    if (accounts.some(item => item.accountNumber && (!item.bankName || !item.accountName))) { setError("Enter the bank name and registered account name for every account number before publishing payment details."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await setDoc(doc(db, "publicSettings", "paymentInstructions"), { ...next, updatedAt: serverTimestamp(), updatedBy: user.uid });
      await recordAuditEvent({ user, claims, action: "payment_instructions_updated", entityType: "paymentInstructions", entityId: "paymentInstructions", summary: "Updated customer bank-transfer instructions." });
      setPaymentInstructions(next);
      setMessage("Customer bank transfer instructions have been saved.");
    } catch (err) { setError(err.message || "Could not save payment instructions."); }
    finally { setBusy(false); }
  }

  async function loadDriveIntegration() {
    if (!claims.superAdmin || !user) return;
    try {
      const snapshot = await getDoc(doc(db, "publicSettings", "driveIntegration"));
      const data = snapshot.exists() ? snapshot.data() : {};
      setDriveIntegrationDraft({
        clientId: String(data.clientId || import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID || ""),
        folderId: String(data.folderId || import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || "")
      });
    } catch (err) {
      setError(err.message || "Could not load Google Drive integration settings.");
    }
  }

  async function saveDriveIntegration(e) {
    e.preventDefault();
    if (!claims.superAdmin || !user) return;
    const clientId = driveIntegrationDraft.clientId.trim();
    const folderId = driveIntegrationDraft.folderId.trim();
    if (!clientId || !clientId.endsWith(".apps.googleusercontent.com") || clientId.length > 200) {
      setError("Enter the Google OAuth Web Client ID ending in .apps.googleusercontent.com.");
      return;
    }
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(folderId)) {
      setError("Enter a valid Google Drive shared folder ID.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      await setDoc(doc(db, "publicSettings", "driveIntegration"), {
        clientId, folderId, updatedAt: serverTimestamp(), updatedBy: user.uid
      });
      clearGoogleDriveConfigCache();
      await recordAuditEvent({
        user, claims, action: "drive_integration_configured",
        entityType: "driveIntegration", entityId: "driveIntegration",
        summary: "Updated Google Drive OAuth client and shared folder identifiers."
      });
      setDriveIntegrationDraft({ clientId, folderId });
      setMessage("Google Drive integration settings saved. New Drive operations will use these settings.");
    } catch (err) {
      setError(err.message || "Could not save Google Drive integration settings.");
    } finally {
      setBusy(false);
    }
  }

  async function loadPaymentDeclarations() {
    if (!user) return;
    if (claims.staffRole && claims.staffRole !== "finance" && !claims.superAdmin) { setPaymentDeclarations([]); return; }
    setDeclarationsLoading(true);
    try {
      const source = claims.superAdmin || claims.staffRole === "finance"
        ? collection(db, "paymentDeclarations")
        : query(collection(db, "paymentDeclarations"), where("customerUid", "==", user.uid));
      const snapshot = await getDocs(source);
      setPaymentDeclarations(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load payment declarations."); }
    finally { setDeclarationsLoading(false); }
  }

  async function copyPaymentAccountNumber(accountNumber) {
    try {
      await navigator.clipboard.writeText(String(accountNumber || ""));
      setMessage("Bank account number copied.");
      setError("");
    } catch {
      setError("Could not copy automatically. Please select and copy the account number manually.");
    }
  }

  async function submitPaymentDeclaration(e) {
    e.preventDefault();
    if (!user || claims.superAdmin || claims.staffRole) return;
    const formElement = e.currentTarget;
    setBusy(true); setError(""); setMessage("");
    try {
      const order = myOrders.find(item => item.id === declarationForm.orderId);
      const amount = Number(declarationForm.amount);
      const reference = declarationForm.reference.trim();
      if (!order) throw new Error("Select one of your orders.");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter the amount you transferred.");
      if (!reference) throw new Error("Enter the bank transfer narration or transaction reference.");
      if (!declarationForm.transferDate) throw new Error("Select the transfer date.");
      if (!paymentEvidenceFile) throw new Error("Attach a transfer receipt or payment evidence image/PDF.");
      const evidenceTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!evidenceTypes.includes(paymentEvidenceFile.type)) throw new Error("Payment evidence must be a JPG, PNG, WebP image or PDF.");
      if (paymentEvidenceFile.size <= 0 || paymentEvidenceFile.size > 15 * 1024 * 1024) throw new Error("Payment evidence must be no larger than 15 MB.");
      const uploaded = await uploadPaymentEvidenceToCompanyDrive(paymentEvidenceFile, {
        idToken: await user.getIdToken(),
        orderId: order.id,
        uploadedBy: user.uid
      });
      await addDoc(collection(db, "paymentDeclarations"), {
        orderId: order.id, orderNumber: order.orderNumber || order.id,
        customerUid: user.uid, customerName: user.displayName || profileForm.displayName || "",
        amount, currency: "NGN", method: "Bank transfer", reference,
        transferDate: declarationForm.transferDate, payerName: declarationForm.payerName.trim(),
        note: declarationForm.note.trim(), status: "pending",
        evidenceFileId: uploaded.fileId, evidenceFileName: uploaded.name,
        evidenceContentType: uploaded.mimeType, evidenceSize: uploaded.size,
        evidenceDriveUrl: uploaded.webViewLink,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      setDeclarationForm({ orderId: "", amount: "", reference: "", transferDate: localDateString(), payerName: "", note: "" });
      setPaymentEvidenceFile(null);
      formElement.reset();
      setMessage("Your transfer declaration and private payment evidence have been submitted for review. This is not yet a confirmed payment.");
      await loadPaymentDeclarations();
    } catch (err) { setError(err.message || "Could not submit your transfer declaration."); }
    finally { setBusy(false); }
  }

  async function reviewPaymentDeclaration(item, decision) {
    if (!(claims.superAdmin || claims.staffRole === "finance") || !item?.id || item.status !== "pending") return;
    setBusy(true); setError(""); setMessage("");
    try {
      const reviewNote = String(declarationReviewNotes[item.id] || "").trim();
      const declarationRef = doc(db, "paymentDeclarations", item.id);
      const orderRef = doc(db, "orders", item.orderId);
      if (decision === "verified") {
        const paymentRef = doc(db, "payments", item.id);
        const legacyLedger = await getDocs(query(collection(db, "payments"), where("orderId", "==", item.orderId)));
        const legacyPaid = legacyLedger.docs.reduce((sum, row) => sum + Number(row.data().amount || 0), 0);
        await runTransaction(db, async transaction => {
          const [declarationSnap, orderSnap, paymentSnap] = await Promise.all([
            transaction.get(declarationRef),
            transaction.get(orderRef),
            transaction.get(paymentRef)
          ]);
          if (!declarationSnap.exists() || declarationSnap.data().status !== "pending") throw new Error("This declaration has already been reviewed. Refresh the list.");
          if (paymentSnap.exists()) throw new Error("A payment ledger entry already exists for this declaration. Reconcile the order balance before retrying.");
          if (!orderSnap.exists() || orderSnap.data().customerUid !== item.customerUid) throw new Error("The linked order could not be verified.");
          const alreadyPaid = typeof orderSnap.data().amountPaid === "number" ? orderSnap.data().amountPaid : legacyPaid;
          const newPaid = alreadyPaid + Number(declarationSnap.data().amount || 0);
          const quoted = Number(orderSnap.data().amount || 0);
          const paymentStatus = quoted > 0 && newPaid >= quoted ? "paid" : newPaid > 0 ? "part_paid" : "unpaid";
          transaction.set(paymentRef, {
            orderId: item.orderId, orderNumber: item.orderNumber || item.orderId,
            customerUid: item.customerUid, customerName: item.customerName || "",
            amount: Number(declarationSnap.data().amount), currency: "NGN", method: declarationSnap.data().method || "Bank transfer",
            reference: declarationSnap.data().reference || "", note: "Verified from customer transfer declaration " + item.id,
            declarationId: item.id, createdAt: serverTimestamp(), createdBy: user.uid
          });
          transaction.update(orderRef, { amountPaid: newPaid, paymentStatus, lastPaymentId: paymentRef.id, updatedAt: serverTimestamp() });
          transaction.update(declarationRef, { status: "verified", reviewNote, reviewedAt: serverTimestamp(), reviewedBy: user.uid, updatedAt: serverTimestamp() });
          const noticeRef = doc(collection(db, "notifications"));
          transaction.set(noticeRef, {
            customerUid: item.customerUid,
            declarationId: item.id,
            orderId: item.orderId,
            type: "payment_update",
            paymentStatus: "verified",
            title: "Your bank transfer has been verified",
            message: "Your payment of ₦" + Number(declarationSnap.data().amount).toLocaleString("en-NG") + " has been verified and added to your order balance.",
            createdAt: serverTimestamp(),
            readAt: null
          });
        });
        setMessage("Transfer declaration verified and added to the payment ledger. The order payment status has been reconciled.");
      } else {
        await runTransaction(db, async transaction => {
          const declarationSnap = await transaction.get(declarationRef);
          if (!declarationSnap.exists() || declarationSnap.data().status !== "pending") throw new Error("This declaration has already been reviewed. Refresh the list.");
          transaction.update(declarationRef, { status: "rejected", reviewNote, reviewedAt: serverTimestamp(), reviewedBy: user.uid, updatedAt: serverTimestamp() });
          const noticeRef = doc(collection(db, "notifications"));
          transaction.set(noticeRef, {
            customerUid: declarationSnap.data().customerUid,
            declarationId: item.id,
            orderId: declarationSnap.data().orderId,
            type: "payment_update",
            paymentStatus: "rejected",
            title: "Your bank transfer needs attention",
            message: (reviewNote || "Your transfer declaration was not verified. Please contact the team for assistance.").slice(0, 500),
            createdAt: serverTimestamp(),
            readAt: null
          });
        });
        setMessage("Transfer declaration rejected. The customer can see the review note.");
      }
      await recordAuditEvent({ user, claims, action: "payment_declaration_reviewed", entityType: "paymentDeclaration", entityId: item.id, summary: "Payment declaration " + decision + " for order " + (item.orderNumber || item.orderId) + "." });
      await Promise.all([loadPaymentDeclarations(), loadPayments(), loadOrders()]);
    } catch (err) { setError(err.message || "Could not review this payment declaration."); }
    finally { setBusy(false); }
  }

  async function recordPayment(e) {
    e.preventDefault();
    if (!claims.superAdmin || !paymentForm.orderId) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const order = orders.find(item => item.id === paymentForm.orderId);
      const amount = Number(paymentForm.amount);
      if (!order) throw new Error("Select an order.");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a payment amount greater than zero.");
      const orderRef = doc(db, "orders", order.id);
      const paymentRef = doc(collection(db, "payments"));
      const legacyLedger = await getDocs(query(collection(db, "payments"), where("orderId", "==", order.id)));
      const legacyPaid = legacyLedger.docs.reduce((sum, row) => sum + Number(row.data().amount || 0), 0);
      await runTransaction(db, async transaction => {
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new Error("The selected order no longer exists.");
        const paidBefore = typeof orderSnap.data().amountPaid === "number" ? orderSnap.data().amountPaid : legacyPaid;
        const paidAfter = paidBefore + amount;
        const quoted = Number(orderSnap.data().amount || 0);
        const paymentStatus = quoted > 0 && paidAfter >= quoted ? "paid" : "part_paid";
        transaction.set(paymentRef, {
          orderId: order.id, orderNumber: order.orderNumber || order.id,
          customerUid: orderSnap.data().customerUid, customerName: orderSnap.data().customerName || "",
          amount, currency: "NGN", method: paymentForm.method,
          reference: paymentForm.reference.trim(), note: paymentForm.note.trim(),
          createdAt: serverTimestamp(), createdBy: user.uid
        });
        transaction.update(orderRef, { amountPaid: paidAfter, paymentStatus, updatedAt: serverTimestamp() });
      });
      setPaymentForm({ orderId: "", amount: "", method: "Bank transfer", reference: "", note: "" });
      setMessage("Payment transaction recorded and the order payment status reconciled successfully.");
      await Promise.all([loadPayments(), loadOrders()]);
    } catch (err) { setError(err.message || "Could not record payment."); }
    finally { setBusy(false); }
  }


  function orderPaidTotal(order) {
    if (typeof order.amountPaid === "number") return order.amountPaid;
    return payments.filter(payment => payment.orderId === order.id).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  }

  function printOrderInvoice(order) {
    if (!order || !Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return;
    printOrderInvoiceDocument(order, payments, [], {
      currencySymbol: sym,
      taxLabel: businessConfig.businessRules?.taxLabel || "VAT",
      companyProfile: companyProfileDraft
    });
  }

  function printOrderQuotation(order) {
    if (!order || !Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return;
    printQuotationDocument(order, {
      currencySymbol: sym,
      taxLabel: businessConfig.businessRules?.taxLabel || "VAT",
      companyProfile: companyProfileDraft
    });
  }

  async function loadProducts() {
    if (!user) return;
    setProductsLoading(true); setError("");
    try {
      const snapshot = await getDocs(collection(db, "products"));
      setProducts(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.name || "").localeCompare(b.name || "")));
      if (!claims.staffRole && !claims.superAdmin) {
        const favourites = await getDocs(collection(db, "customerFavourites", user.uid, "items"));
        setFavouriteProductIds(favourites.docs.map(item => item.id));
      }
    } catch (err) { setError(err.message || "Could not load products."); }
    finally { setProductsLoading(false); }
  }

  function handlePortalAddToBasket(product, options = {}) {
    if (!product?.id) return;
    const next = addItemToCart(portalBasket, product, options);
    setPortalBasket(next);
    saveCart(next);
    setMessage(`${product.name} added to your order basket (${cartSummary(next).totalCount} item(s) total).`);
  }

  function transferPortalBasketToOrder() {
    if (!portalBasket.length) return;
    const totalQty = Math.min(50, Math.max(1, portalBasket.reduce((s, i) => s + Number(i.quantity || 1), 0)));
    const summaryTitle = portalBasket.length === 1
      ? portalBasket[0].name
      : `${portalBasket[0].name} + ${portalBasket.length - 1} more item(s)`;
    const lines = portalBasket.map((item, idx) => {
      const opts = [item.size ? `Size: ${item.size}` : "", item.colour ? `Colour: ${item.colour}` : ""].filter(Boolean).join(", ");
      const unit = Number(item.price || 0) > 0 ? `${sym}${Number(item.price).toLocaleString("en-NG")}` : "Price on request";
      return `${idx + 1}. ${item.name}${opts ? ` (${opts})` : ""} × ${item.quantity} — ${unit}`;
    });
    setCustomerOrderForm(current => ({
      ...current,
      item: summaryTitle.slice(0, 120),
      quantity: String(totalQty),
      instructions: ["Order basket items:\n" + lines.join("\n"), current.instructions].filter(Boolean).join("\n\n").slice(0, 1500)
    }));
    const orderForm = document.getElementById("customer-order-request");
    orderForm?.scrollIntoView({ behavior: "smooth", block: "center" });
    setMessage("Your basket items have been loaded into the custom order request below. Review and submit when ready.");
  }

  function requestCatalogueDesign(product) {
    if (!product?.id) return;
    const categoryText = String(product.category || "").toLowerCase();
    const orderCategory = categoryText.includes("bridal") || categoryText.includes("wedding") ? "Bridal and occasion wear"
      : categoryText.includes("women") || categoryText.includes("dress") ? "Women’s clothing"
      : categoryText.includes("traditional") || categoryText.includes("agbada") || categoryText.includes("senator") ? "Traditional Nigerian attire"
      : categoryText.includes("corporate") || categoryText.includes("uniform") || categoryText.includes("industrial") ? "Corporate or institutional uniforms"
      : (businessConfig.clothingCategories?.[0] || "Men’s clothing");
    setCustomerOrderForm(current => ({
      ...current,
      category: orderCategory,
      item: String(product.name || "").slice(0, 120),
      fabric: product.fabricOptions?.[0] || current.fabric,
      colour: product.availableColors?.[0] || current.colour,
      instructions: [current.instructions, "Catalogue design reference: " + product.name + " (catalogue ID: " + product.id + "). Please confirm current availability, final price and customisation before accepting the order."].filter(Boolean).join("\n").slice(0, 1500)
    }));
    setSelectedProductDetail(null);
    const orderForm = document.getElementById("customer-order-request");
    orderForm?.scrollIntoView({ behavior: "smooth", block: "center" });
    orderForm?.querySelector("input, select, textarea")?.focus({ preventScroll: true });
    setMessage("The selected catalogue design has been added to your custom order request. Review the details and submit when ready.");
  }

  async function toggleProductFavourite(product) {
    if (!user || claims.staffRole || claims.superAdmin || !product?.id) return;
    setError(""); setMessage("");
    const favouriteRef = doc(db, "customerFavourites", user.uid, "items", product.id);
    const alreadySaved = favouriteProductIds.includes(product.id);
    try {
      if (alreadySaved) {
        await deleteDoc(favouriteRef);
        setFavouriteProductIds(current => current.filter(id => id !== product.id));
        setMessage(product.name + " removed from your saved designs.");
      } else {
        await setDoc(favouriteRef, { customerUid: user.uid, productId: product.id, productName: product.name || "", createdAt: serverTimestamp() });
        setFavouriteProductIds(current => [...current, product.id]);
        setMessage(product.name + " saved to your favourites.");
      }
    } catch (err) { setError(err.message || "Could not update your saved designs."); }
  }

  async function uploadProductImages() {
    if (!claims.superAdmin) return;
    const files = productImageFiles;
    if (!files.length) { setError("Choose one or more product images from your device first."); return; }
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (files.some(file => !allowedTypes.includes(file.type))) { setError("Product images must be JPG, PNG or WebP files."); return; }
    if (files.some(file => file.size > 10 * 1024 * 1024)) { setError("Each product image must be 10 MB or smaller."); return; }
    const existingGallery = productForm.galleryImages.split(",").map(value => value.trim()).filter(Boolean);
    const currentCount = (productForm.imageUrl.trim() ? 1 : 0) + existingGallery.length;
    if (currentCount + files.length > 9) { setError("A product can have one main image and up to eight additional gallery images."); return; }
    setProductImagesUploading(true); setError(""); setMessage("");
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const driveFile = await uploadFileToGoogleDrive(file, {
          folder: "Product Images",
          uploadedBy: user.uid,
          visibility: "public",
          idToken: await user.getIdToken()
        });
        uploadedUrls.push(driveFile.previewUrl || driveFile.webViewLink);
      }
      const nextMainImage = productForm.imageUrl.trim() || uploadedUrls.shift() || "";
      const nextGallery = [...existingGallery, ...uploadedUrls];
      setProductForm(current => ({
        ...current,
        imageUrl: current.imageUrl.trim() || nextMainImage,
        galleryImages: nextGallery.join(", ")
      }));
      setProductImageFiles([]);
      const picker = document.getElementById("mrfop-product-image-picker");
      if (picker) picker.value = "";
      setMessage(files.length + " product image(s) uploaded to the company Google Drive and added to this product form. Save the product to publish the changes.");
    } catch (err) {
      setError(err.message || "Could not upload product images to Google Drive.");
    } finally {
      setProductImagesUploading(false);
    }
  }

  // The public catalogue shows a separate, sanitised copy of a product (no cost, stock, SKU or barcode). Keep it in the same batch as the product.
  function syncPublicProduct(batch, productId, product) {
    const ref = doc(db, "publicProducts", productId);
    if (isPublic(product)) batch.set(ref, toPublicProduct(product, serverTimestamp())); else batch.delete(ref);
  }

  async function setProductArchived(product, archived) {
    if (!claims.superAdmin || !product?.id) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "products", product.id), { active: !archived, updatedAt: serverTimestamp() });
      syncPublicProduct(batch, product.id, { ...product, active: !archived });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: archived ? "product_archived" : "product_restored", entityType: "product", entityId: product.id, summary: product.name + (archived ? " archived (removed from the public catalogue)." : " restored.") });
      setMessage(product.name + (archived ? " has been archived and hidden from customers and the public catalogue." : " has been restored."));
      await loadProducts();
    } catch (err) { setError(err.message || "Could not change the product status."); }
    finally { setBusy(false); }
  }

  async function syncPublicCatalogue() {
    if (!claims.superAdmin) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const existing = await getDocs(collection(db, "publicProducts"));
      const plan = planCatalogueSync(products, existing.docs.map(item => item.id));
      for (let i = 0; i < plan.length; i += 200) {
        const batch = writeBatch(db);
        plan.slice(i, i + 200).forEach(step => step.op === "set" ? syncPublicProduct(batch, step.id, products.find(item => item.id === step.id)) : batch.delete(doc(db, "publicProducts", step.id)));
        await batch.commit();
      }
      const sets = plan.filter(step => step.op === "set").length, deletes = plan.length - sets;
      await recordAuditEvent({ user, claims, action: "public_catalogue_synced", entityType: "product", entityId: "publicProducts", summary: sets + " published, " + deletes + " removed." });
      setMessage("Public catalogue synchronised: " + sets + " product(s) published, " + deletes + " removed.");
    } catch (err) { setError(err.message || "Could not synchronise the public catalogue."); }
    finally { setBusy(false); }
  }

  async function createProduct(e) {
    e.preventDefault();
    if (!claims.superAdmin) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const name = productForm.name.trim();
      const sku = productForm.sku.trim();
      const price = Number(productForm.price);
      const stock = Number(productForm.stock);
      if (!name || !sku) throw new Error("Enter both a product name and SKU.");
      const costPrice = Number(productForm.costPrice || 0);
      const parseOptions = value => value.split(",").map(item => item.trim()).filter(Boolean);
      const galleryImages = parseOptions(productForm.galleryImages);
      const availableColors = parseOptions(productForm.availableColors);
      const availableSizes = parseOptions(productForm.availableSizes);
      const barcode = String(productForm.barcode || "").trim().slice(0, 64);
      if (barcode && products.some(item => item.barcode === barcode && item.id !== (typeof editingProductId === "string" ? editingProductId : ""))) throw new Error("Another product already uses this barcode. Barcodes must be unique.");
      const fabricOptions = parseOptions(productForm.fabricOptions);
      const customizationOptions = parseOptions(productForm.customizationOptions);
      if (!Number.isFinite(price) || price < 0) throw new Error("Enter a valid selling price.");
      if (!Number.isFinite(costPrice) || costPrice < 0) throw new Error("Enter a valid product cost price.");
      if (!Number.isInteger(stock) || stock < 0) throw new Error("Opening stock must be a whole number of zero or more.");
      if (galleryImages.length > 8 || availableColors.length > 12 || availableSizes.length > 12 || fabricOptions.length > 12 || customizationOptions.length > 12) throw new Error("Use no more than 8 gallery images and 12 options in each other list.");
      if ([productForm.imageUrl.trim(), ...galleryImages].some(url => url && !/^https:\/\//i.test(url))) throw new Error("Product and gallery images must use HTTPS URLs.");
      const productRef = doc(collection(db, "products"));
      const batch = writeBatch(db);
      const productData = {
        name, sku, category: productForm.category, description: productForm.description.trim(),
        price, costPrice, currency: "NGN", stock, imageUrl: productForm.imageUrl.trim(),
        galleryImages, availableColors, fabricOptions, customizationOptions, availableSizes, featured: !!productForm.featured, barcode, published: !!productForm.published, availability: productForm.availability, active: true,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user.uid
      };
      batch.set(productRef, productData);
      syncPublicProduct(batch, productRef.id, productData);
      if (stock > 0) {
        const openingMovementRef = doc(collection(db, "inventoryMovements"));
        batch.set(openingMovementRef, {
          productId: productRef.id, productName: name, sku, type: "in",
          quantity: stock, previousStock: 0, newStock: stock,
          createdAt: serverTimestamp(), createdBy: user.uid, reason: "opening_stock"
        });
      }
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "inventory_stock_adjusted", entityType: "product", entityId: productRef.id, summary: "Created " + name + " with opening stock of " + stock + " units." });
      setProductForm({ name: "", sku: "", category: "Custom clothing", description: "", price: "", costPrice: "", stock: "0", imageUrl: "", galleryImages: "", availableColors: "", fabricOptions: "", customizationOptions: "", availableSizes: "", featured: false, barcode: "", published: false, availability: "available" });
      setProductImageFiles([]);
      setMessage("Product added to inventory successfully.");
      await loadProducts();
    } catch (err) { setError(err.message || "Could not add product."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (!editingProductId) return;
    productFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editingProductId]);

  function startProductEdit(product) {
    setEditingProductId(product.id);
    setProductForm({ name: product.name || "", sku: product.sku || "", category: product.category || "Other", description: product.description || "", price: String(product.price ?? ""), costPrice: String(product.costPrice ?? ""), stock: String(product.stock ?? 0), imageUrl: product.imageUrl || "", galleryImages: (product.galleryImages || []).join(", "), availableColors: (product.availableColors || []).join(", "), fabricOptions: (product.fabricOptions || []).join(", "), customizationOptions: (product.customizationOptions || []).join(", "), availableSizes: (product.availableSizes || []).join(", "), featured: !!product.featured, barcode: product.barcode || "", published: product.published === true, availability: product.availability || "available" });
    setError(""); setMessage("Editing " + (product.name || "product") + ". Update the details in the form above.");
  }

  async function saveProductEdit(e) {
    e.preventDefault();
    if (!claims.superAdmin || !editingProductId) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const name = productForm.name.trim();
      const sku = productForm.sku.trim();
      const price = Number(productForm.price);
      const costPrice = Number(productForm.costPrice || 0);
      if (!name || !sku) throw new Error("Enter both a product name and SKU.");
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(costPrice) || costPrice < 0) throw new Error("Enter valid non-negative selling and cost prices.");
      const parseOptions = value => value.split(",").map(item => item.trim()).filter(Boolean);
      const galleryImages = parseOptions(productForm.galleryImages);
      const availableColors = parseOptions(productForm.availableColors);
      const availableSizes = parseOptions(productForm.availableSizes);
      const barcode = String(productForm.barcode || "").trim().slice(0, 64);
      if (barcode && products.some(item => item.barcode === barcode && item.id !== (typeof editingProductId === "string" ? editingProductId : ""))) throw new Error("Another product already uses this barcode. Barcodes must be unique.");
      const fabricOptions = parseOptions(productForm.fabricOptions);
      const customizationOptions = parseOptions(productForm.customizationOptions);
      if (galleryImages.length > 8 || availableColors.length > 12 || availableSizes.length > 12 || fabricOptions.length > 12 || customizationOptions.length > 12) throw new Error("Use no more than 8 gallery images and 12 options in each other list.");
      if ([productForm.imageUrl.trim(), ...galleryImages].some(url => url && !/^https:\/\//i.test(url))) throw new Error("Product and gallery images must use HTTPS URLs.");
      const productChanges = { name, sku, category: productForm.category, description: productForm.description.trim(), price, costPrice, imageUrl: productForm.imageUrl.trim(), galleryImages, availableColors, fabricOptions, customizationOptions, availableSizes, featured: !!productForm.featured, barcode, published: !!productForm.published, availability: productForm.availability, updatedAt: serverTimestamp() };
      const batch = writeBatch(db);
      batch.update(doc(db, "products", editingProductId), productChanges);
      syncPublicProduct(batch, editingProductId, { ...(products.find(item => item.id === editingProductId) || {}), ...productChanges });
      await batch.commit();
      setEditingProductId("");
      setProductForm({ name: "", sku: "", category: "Custom clothing", description: "", price: "", costPrice: "", stock: "0", imageUrl: "", galleryImages: "", availableColors: "", fabricOptions: "", customizationOptions: "", availableSizes: "", featured: false, barcode: "", published: false, availability: "available" });
      setProductImageFiles([]);
      setMessage("Product details updated successfully. Stock quantity was not changed.");
      await loadProducts();
    } catch (err) { setError(err.message || "Could not update product."); }
    finally { setBusy(false); }
  }

  async function adjustStock(product, direction) {
    if (!claims.superAdmin || !product?.id) return;
    const quantity = Number(stockAdjustments[product.id] || 0);
    if (!Number.isInteger(quantity) || quantity <= 0) { setError("Enter a whole-number quantity greater than zero."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const productRef = doc(db, "products", product.id);
      const movementRef = doc(collection(db, "inventoryMovements"));
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(productRef);
        if (!snapshot.exists()) throw new Error("This product no longer exists.");
        const currentStock = Number(snapshot.data().stock || 0);
        const nextStock = currentStock + (direction === "in" ? quantity : -quantity);
        if (nextStock < 0) throw new Error("There is not enough stock to record this stock-out.");
        transaction.update(productRef, { stock: nextStock, updatedAt: serverTimestamp() });
        transaction.set(movementRef, {
          productId: product.id, productName: product.name, sku: product.sku,
          type: direction, quantity, previousStock: currentStock, newStock: nextStock,
          createdAt: serverTimestamp(), createdBy: user.uid
        });
      });
      await recordAuditEvent({ user, claims, action: "inventory_stock_adjusted", entityType: "product", entityId: product.id, summary: "Recorded stock " + direction + " of " + quantity + " units for " + product.name + "." });
      setStockAdjustments(current => ({ ...current, [product.id]: "" }));
      setMessage(direction === "in" ? "Stock added successfully." : "Stock issued successfully.");
      await loadProducts();
    } catch (err) { setError(err.message || "Could not update stock."); }
    finally { setBusy(false); }
  }

  async function loadExpenses() {
    if (!(claims.superAdmin || claims.staffRole === "finance")) return;
    setExpensesLoading(true); setError("");
    try {
      const snapshot = await getDocs(collection(db, "expenses"));
      setExpenses(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.expenseDate || "").localeCompare(a.expenseDate || "") || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load expenses."); }
    finally { setExpensesLoading(false); }
  }

  async function recordExpense(e) {
    e.preventDefault(); if (!(claims.superAdmin || claims.staffRole === "finance") || (expenseEditingId && !claims.superAdmin)) return; setBusy(true); setError(""); setMessage("");
    try {
      const title=expenseForm.title.trim(), amount=Number(expenseForm.amount);
      if(!title) throw new Error("Enter an expense description."); if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter an expense amount greater than zero.");
      const payload={title,category:expenseForm.category,amount,currency:"NGN",expenseDate:expenseForm.expenseDate,method:expenseForm.method,note:expenseForm.note.trim()};
      if(expenseEditingId){await updateDoc(doc(db,"expenses",expenseEditingId),{...payload,updatedAt:serverTimestamp()});setMessage("Expense updated successfully.");}else{await addDoc(collection(db,"expenses"),{...payload,createdAt:serverTimestamp(),createdBy:user.uid});setMessage("Business expense recorded successfully.");}
      setExpenseEditingId("");setExpenseForm({title:"",category:"Operations",amount:"",expenseDate:localDateString(),method:"Cash",note:""});await loadExpenses();
    } catch(err){setError(err.message||"Could not save expense.");} finally{setBusy(false);}
  }
  function editExpense(item){setExpenseEditingId(item.id);setExpenseForm({title:item.title||"",category:item.category||"Operations",amount:String(item.amount||""),expenseDate:item.expenseDate||localDateString(),method:item.method||"Cash",note:item.note||""});setMessage("Editing selected expense.");}
  async function removeExpense(item){if(!claims.superAdmin||!window.confirm("Permanently delete this expense?"))return;setBusy(true);setError("");try{await deleteDoc(doc(db,"expenses",item.id));if(expenseEditingId===item.id){setExpenseEditingId("");setExpenseForm({title:"",category:"Operations",amount:"",expenseDate:localDateString(),method:"Cash",note:""});}setMessage("Expense deleted.");await loadExpenses();}catch(err){setError(err.message||"Could not delete expense.");}finally{setBusy(false);}}

  async function loadSales() {
    if (!(claims.superAdmin || ["manager", "sales", "finance"].includes(claims.staffRole))) return;
    setSalesLoading(true); setError("");
    try {
      const snapshot = await getDocs(collection(db, "sales"));
      setSales(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      setPosReturnsLoading(true);
      try {
        const retSnap = await getDocs(collection(db, "posReturns"));
        setPosReturns(retSnap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      } catch {
        setPosReturns([]);
      } finally {
        setPosReturnsLoading(false);
      }
    } catch (err) { setError(err.message || "Could not load sales history."); }
    finally { setSalesLoading(false); }
  }

  function addProductToCart(product, quantity) {
    const existing = saleCart.find(item => item.productId === product.id);
    const nextQuantity = quantity + (existing?.quantity || 0);
    if (nextQuantity > Number(product.stock || 0)) { setError("The requested quantity exceeds the available stock (" + Number(product.stock || 0) + " of " + product.name + ")."); return false; }
    setError("");
    setSaleCart(current => existing
      ? current.map(item => item.productId === product.id ? { ...item, quantity: nextQuantity } : item)
      : [...current, { productId: product.id, name: product.name, sku: product.sku, price: Number(product.price || 0), quantity }]);
    return true;
  }

  function addSaleItem() {
    const product = products.find(item => item.id === saleProductId);
    const quantity = Number(saleQuantity);
    if (!product) { setError("Select a product to add to the sale."); return; }
    if (!Number.isInteger(quantity) || quantity < 1) { setError("Enter a whole-number quantity greater than zero."); return; }
    if (addProductToCart(product, quantity)) { setSaleProductId(""); setSaleQuantity("1"); }
  }

  function scanSaleCode(code) {
    const product = findProductByCode(products, code);
    if (!product) { setError("No active product matches the code \"" + code + "\"."); return; }
    if (Number(product.stock || 0) <= 0) { setError(product.name + " is out of stock."); return; }
    addProductToCart(product, 1);
  }

  const maxPosDiscountPercent = claims.superAdmin
    ? Number(businessConfig.posDiscountLimits?.superAdmin ?? 100)
    : Number(businessConfig.posDiscountLimits?.[claims.staffRole] ?? 0);
  const posCartSubtotal = saleCart.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const posRequestedDiscount = Math.max(0, Math.min(maxPosDiscountPercent, Number(saleForm.discountPercent || 0) || 0));
  const posDiscountAmount = Number(((posCartSubtotal * posRequestedDiscount) / 100).toFixed(2));
  const posTaxRatePercent = Number(businessConfig.businessRules?.taxRatePercent || 0);
  const posTaxLabel = businessConfig.businessRules?.taxLabel || "VAT";
  const posTaxAmount = Number((((posCartSubtotal - posDiscountAmount) * posTaxRatePercent) / 100).toFixed(2));
  const posGrandTotal = Number(Math.max(0, posCartSubtotal - posDiscountAmount + posTaxAmount).toFixed(2));

  async function completeSale(e) {
    e.preventDefault();
    if (!canOperatePOS || !saleCart.length) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const requestedPct = Number(saleForm.discountPercent || 0);
      if (!Number.isFinite(requestedPct) || requestedPct < 0 || requestedPct > maxPosDiscountPercent) {
        throw new Error(`Your discount limit is ${maxPosDiscountPercent}%.`);
      }
      const amountPaid = Number(saleForm.amountPaid);
      if (!Number.isFinite(amountPaid) || amountPaid < 0) throw new Error("Enter a valid amount received (zero or more).");
      const saleRef = doc(collection(db, "sales"));
      const receiptNumber = "MFS-" + Date.now().toString().slice(-9);
      await runTransaction(db, async transaction => {
        const productRefs = saleCart.map(item => doc(db, "products", item.productId));
        const snapshots = [];
        for (const productRef of productRefs) snapshots.push(await transaction.get(productRef));
        let subtotal = 0;
        let totalCost = 0;
        const saleItems = [];
        snapshots.forEach((snapshot, index) => {
          if (!snapshot.exists()) throw new Error("A product in this cart no longer exists.");
          const product = snapshot.data();
          const cartItem = saleCart[index];
          const quantity = cartItem.quantity;
          const available = Number(product.stock || 0);
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > available) throw new Error("Insufficient stock for " + (product.name || cartItem.name) + ". Refresh inventory and try again.");
          const price = Number(product.price || 0);
          const costPrice = Number(product.costPrice || 0);
          subtotal += price * quantity;
          totalCost += costPrice * quantity;
          saleItems.push({ productId: cartItem.productId, name: product.name || cartItem.name, sku: product.sku || cartItem.sku, quantity, unitPrice: price, unitCost: costPrice, lineTotal: price * quantity });
        });
        const discountAmount = Number(((subtotal * requestedPct) / 100).toFixed(2));
        const taxAmount = Number((((subtotal - discountAmount) * posTaxRatePercent) / 100).toFixed(2));
        const total = Number(Math.max(0, subtotal - discountAmount + taxAmount).toFixed(2));
        if (amountPaid > total + 0.01) throw new Error("Amount received cannot exceed the sale total.");
        saleItems.forEach((item, index) => {
          const productRef = productRefs[index];
          const currentStock = Number(snapshots[index].data().stock || 0);
          const nextStock = currentStock - item.quantity;
          transaction.update(productRef, { stock: nextStock, updatedAt: serverTimestamp() });
          const movementRef = doc(collection(db, "inventoryMovements"));
          transaction.set(movementRef, {
            productId: item.productId, productName: item.name, sku: item.sku,
            type: "out", quantity: item.quantity, previousStock: currentStock,
            newStock: nextStock, createdAt: serverTimestamp(), createdBy: user.uid,
            reason: "sale", receiptNumber
          });
        });
        transaction.set(saleRef, {
          receiptNumber, customerName: saleForm.customerName.trim() || "Walk-in customer",
          items: saleItems, subtotal, discountPercent: requestedPct, discountAmount,
          taxRatePercent: posTaxRatePercent, taxLabel: posTaxLabel, taxAmount,
          total, totalCost, grossProfit: Number((total - taxAmount - totalCost).toFixed(2)),
          amountPaid, balance: Number(Math.max(0, total - amountPaid).toFixed(2)),
          paymentStatus: amountPaid >= total ? "paid" : amountPaid > 0 ? "part_paid" : "unpaid",
          paymentMethod: saleForm.paymentMethod, currency: businessConfig.businessRules?.currencyCode || "NGN",
          createdAt: serverTimestamp(), createdBy: user.uid
        });
      });
      setSaleCart([]); setSaleForm({ customerName: "", paymentMethod: businessConfig.paymentMethods?.[0] || "Cash", amountPaid: "", discountPercent: "0" });
      setMessage("Sale completed. Receipt " + receiptNumber + " has been saved and inventory updated.");
      await Promise.all([loadProducts(), loadSales()]);
    } catch (err) { setError(err.message || "Could not complete the sale."); }
    finally { setBusy(false); }
  }

  async function submitPosReturn(e) {
    e.preventDefault();
    if (!canOperatePOS) return;
    const sale = sales.find(s => s.id === posReturnForm.saleId);
    if (!sale) { setError("Select the original POS receipt for this return."); return; }
    const saleItem = (sale.items || []).find(i => i.productId === posReturnForm.productId);
    if (!saleItem) { setError("Select the returned product from the receipt."); return; }
    const qty = Number(posReturnForm.quantity);
    if (!Number.isInteger(qty) || qty < 1) { setError("Return quantity must be a whole number of 1 or more."); return; }
    const alreadyReturned = posReturns.filter(r => r.saleId === sale.id && r.productId === saleItem.productId).reduce((s, r) => s + Number(r.quantity || 0), 0);
    if (qty > Number(saleItem.quantity || 0) - alreadyReturned) {
      setError(`Only ${Math.max(0, Number(saleItem.quantity || 0) - alreadyReturned)} unit(s) remain returnable for this item.`);
      return;
    }
    const reason = posReturnForm.reason.trim();
    if (reason.length < 4) { setError("Enter a brief reason for the POS return or refund."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const ratio = Number(sale.subtotal || 0) > 0 ? Number(sale.total || 0) / Number(sale.subtotal) : 1;
      const refundAmount = Number((Number(saleItem.unitPrice || 0) * qty * ratio).toFixed(2));
      const returnRef = doc(collection(db, "posReturns"));
      const productRef = doc(db, "products", saleItem.productId);
      const movementRef = doc(collection(db, "inventoryMovements"));
      await runTransaction(db, async transaction => {
        const prodSnap = await transaction.get(productRef);
        if (!prodSnap.exists()) throw new Error("Returned product no longer exists in inventory.");
        const currentStock = Number(prodSnap.data().stock || 0);
        const nextStock = currentStock + qty;
        transaction.update(productRef, { stock: nextStock, updatedAt: serverTimestamp() });
        transaction.set(movementRef, {
          productId: saleItem.productId, productName: saleItem.name || prodSnap.data().name, sku: saleItem.sku || prodSnap.data().sku || "",
          type: "in", quantity: qty, previousStock: currentStock, newStock: nextStock,
          createdAt: serverTimestamp(), createdBy: user.uid, reason: "pos_return", receiptNumber: sale.receiptNumber || sale.id
        });
        transaction.set(returnRef, {
          saleId: sale.id, receiptNumber: sale.receiptNumber || sale.id,
          productId: saleItem.productId, productName: saleItem.name || "Product",
          quantity: qty, refundAmount, refundMethod: posReturnForm.refundMethod,
          reason: reason.slice(0, 300), cashierUid: user.uid,
          cashierName: String(user.displayName || user.email || "Cashier").slice(0, 120),
          createdAt: serverTimestamp()
        });
      });
      await recordAuditEvent({ user, claims, action: "pos_return_recorded", entityType: "posReturn", entityId: returnRef.id, summary: `Returned ${qty} × ${saleItem.name} from ${sale.receiptNumber || sale.id} (${sym}${refundAmount.toLocaleString("en-NG")}).` });
      setPosReturnForm({ saleId: "", productId: "", quantity: "1", refundMethod: businessConfig.paymentMethods?.[0] || "Cash", reason: "" });
      setMessage("POS return & refund recorded and inventory stock restored.");
      await Promise.all([loadProducts(), loadSales()]);
    } catch (err) { setError(err.message || "Could not record the POS return."); }
    finally { setBusy(false); }
  }

  async function loadContactEnquiries() {
    if (!canManageCRM) return;
    setEnquiriesLoading(true);
    try {
      const snap = await getDocs(collection(db, "contactEnquiries"));
      setContactEnquiries(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) { setError(err.message || "Could not load visitor contact enquiries."); }
    finally { setEnquiriesLoading(false); }
  }

  async function updateContactEnquiryStatus(item, status) {
    if (!canManageCRM || !item?.id || !["new", "in_progress", "resolved"].includes(status)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "contactEnquiries", item.id), { status, updatedAt: serverTimestamp(), handledBy: user.uid });
      await recordAuditEvent({ user, claims, action: "contact_enquiry_updated", entityType: "contactEnquiry", entityId: item.id, summary: `Enquiry ${item.reference || item.id} marked ${status}.` });
      setContactEnquiries(rows => rows.map(r => r.id === item.id ? { ...r, status } : r));
      setMessage("Enquiry status updated.");
    } catch (err) { setError(err.message || "Could not update enquiry status."); }
    finally { setBusy(false); }
  }

  async function loadCustomers() {
    if (!canManageCRM) return;
    setCustomerLoading(true); setError("");
    try {
      const snapshot = await getDocs(collection(db, "users"));
      setCustomers(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.displayName || "").localeCompare(b.displayName || "")));
    } catch (err) { setError(err.message || "Could not load customer accounts."); }
    finally { setCustomerLoading(false); }
  }

  async function openCustomer(customer) {
    setSelectedCustomer(customer);
    setCustomerForm({ displayName: customer.displayName || "", phone: customer.phone || "", address: customer.address || "" });
    setCustomerOrders([]); setError("");
    try {
      const snapshot = await getDocs(query(collection(db, "orders"), where("customerUid", "==", customer.uid)));
      setCustomerOrders(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
    } catch (err) { setError("Customer profile opened, but order history could not be loaded: " + (err.message || "permission error")); }
  }

  async function saveCustomer(e) {
    e.preventDefault();
    if (!canManageCRM || !selectedCustomer) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await updateDoc(doc(db, "users", selectedCustomer.uid), { ...customerForm, updatedAt: serverTimestamp() });
      setCustomers(items => items.map(item => item.uid === selectedCustomer.uid ? { ...item, ...customerForm } : item));
      setSelectedCustomer(current => ({ ...current, ...customerForm }));
      setMessage("Customer information updated successfully.");
    } catch (err) { setError(err.message || "Could not update customer information."); }
    finally { setBusy(false); }
  }

  async function loadStaff() {
    if (!claims.superAdmin) return;
    setStaffLoading(true); setError("");
    try {
      const snapshot = await getDocs(collection(db, "roles"));
      setStaffMembers(snapshot.docs.map(item => item.data()).filter(item => item.uid && item.role && item.role !== "customer" && item.role !== "superAdmin"));
    } catch (err) { setError(err.message || "Could not load staff accounts."); }
    finally { setStaffLoading(false); }
  }

  async function removeStaff(uid) {
    if (!claims.superAdmin || !uid || uid === user.uid) return;
    if (!window.confirm("Remove this staff member’s access? Their customer account will remain active.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await deleteDoc(doc(db, "roles", uid));
      setStaffMembers(items => items.filter(item => item.uid !== uid));
      setMessage("Staff access removed. Their account remains a customer account.");
    } catch (err) { setError(err.message || "Could not remove staff access."); }
    finally { setBusy(false); }
  }

  async function addStaff(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const result = await getDocs(query(collection(db, "users"), where("email", "==", staffEmail.trim().toLowerCase())));
      if (result.empty) throw new Error("No customer account was found for that email. Ask the staff member to register first.");
      const target = result.docs[0].data();
      if (target.uid === user.uid) throw new Error("You cannot change your own Super Admin access.");
      await setDoc(doc(db, "roles", target.uid), { uid: target.uid, email: target.email, role: staffRole, updatedAt: serverTimestamp() });
      await recordAuditEvent({ user, claims, action: "staff_role_assigned", entityType: "role", entityId: target.uid, summary: "Assigned role " + staffRole + " to " + (target.email || target.uid) + "." });
      setMessage("Staff permission saved. Ask the staff member to sign out and sign in again.");
      setStaffEmail("");
    } catch (err) { setError(err.message || "Could not update staff permissions."); }
    finally { setBusy(false); }
  }

  React.useEffect(() => {
    if (claims.superAdmin) {
      loadStaff(); loadCustomers(); loadOrders(); loadSales(); loadExpenses(); loadAdminCustomerServices(); loadContactEnquiries();
    } else if (["manager", "sales"].includes(claims.staffRole)) {
      loadCustomers(); loadOrders(); loadSales(); loadAdminCustomerServices(); loadContactEnquiries();
    } else if (claims.staffRole === "tailor") {
      loadOrders(); loadAdminCustomerServices();
    } else if (claims.staffRole === "finance") {
      loadSales(); loadExpenses();
    } else if (claims.staffRole !== "institute" && user) {
      loadMyOrders(); loadMyProfile(); loadMeasurements(); loadTrainingEnquiries();
    }
    if (user && claims.staffRole !== "instructor") {
      loadAppointments(); loadSupportTickets();
      if (claims.superAdmin || claims.staffRole === "finance" || !claims.staffRole) { loadPayments(); loadPaymentDeclarations(); }
      else { setPayments([]); setPaymentDeclarations([]); }
      loadPaymentInstructions(); loadCompanyProfile();
      if (claims.superAdmin) loadDriveIntegration();
      loadProducts();
    }
  }, [claims.superAdmin, claims.staffRole, user?.uid]);

  useEffect(() => {
    if (!user || claims.superAdmin || claims.staffRole) return;
    const pending = consumePendingCartCheckout();
    if (!pending || !pending.length) return;
    const totalQty = Math.min(50, Math.max(1, pending.reduce((s, i) => s + Number(i.quantity || 1), 0)));
    const summaryTitle = pending.length === 1
      ? pending[0].name
      : `${pending[0].name} + ${pending.length - 1} more item(s)`;
    const lines = pending.map((item, idx) => {
      const opts = [item.size ? `Size: ${item.size}` : "", item.colour ? `Colour: ${item.colour}` : ""].filter(Boolean).join(", ");
      const unit = Number(item.price || 0) > 0 ? `${sym}${Number(item.price).toLocaleString("en-NG")}` : "Price on request";
      return `${idx + 1}. ${item.name}${opts ? ` (${opts})` : ""} × ${item.quantity} — ${unit}`;
    });
    setCustomerOrderForm(current => ({
      ...current,
      item: String(summaryTitle).slice(0, 120),
      quantity: String(totalQty),
      instructions: ["Order basket items:\n" + lines.join("\n"), current.instructions].filter(Boolean).join("\n\n").slice(0, 1500)
    }));
    setMessage("Your website order basket has been transferred to your custom order request below. Review and submit to request your formal quotation.");
    window.setTimeout(() => document.getElementById("customer-order-request")?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
  }, [user?.uid, claims.superAdmin, claims.staffRole]);

  useEffect(() => {
    if (!user || !initialSection || !accountNavItems.length || initialRouteHandledRef.current) return;
    const terms = {
      "customer-dashboard": "overview",
      "customer-profile": "profile",
      "customer-orders": "my orders",
      "customer-new-order": "request a custom order",
      "customer-measurements": "measurement",
      "customer-ai-measurement": "ai body measurement",
      "customer-appointments": "appointment",
      "customer-payments": "payment",
      "customer-notifications": "notification",
      "customer-support": "support",
      "student-dashboard": "overview",
      "student-profile": "profile",
      "student-courses": "course",
      "student-lessons": "lesson",
      "student-assignments": "assignment",
      "student-attendance": "attendance",
      "student-results": "assessment",
      "admin-dashboard": "overview",
      "admin-customers": "customer management",
      "admin-orders": "order management",
      "admin-measurements": "measurement",
      "admin-appointments": "appointment",
      "admin-production": "order management",
      "admin-quotations": "quotation",
      "admin-payments": "payment",
      "admin-invoices": "order management",
      "admin-designers": "staff",
      "admin-fashion-gallery": "inventory",
      "admin-fabrics": "fabric catalogue",
      "admin-courses": "course",
      "admin-training-windows": "training window",
      "admin-applications": "application",
      "admin-students": "student",
      "admin-instructors": "instructor",
      "admin-media": "website media",
      "admin-reports": "financial management",
      "admin-settings": "company profile",
      "admin-users": "staff",
      "admin-audit-logs": "audit",
      dashboard: "overview",
      profile: "profile",
      orders: "my orders",
      "new-order": "request a custom order",
      measurements: "measurement",
      "ai-measurement": "ai body measurement",
      appointments: "appointment",
      payments: "payment",
      notifications: "notification",
      support: "support",
      courses: "course",
      lessons: "lesson",
      assignments: "assignment",
      attendance: "attendance",
      results: "assessment",
      customers: "customer management",
      production: "order management",
      quotations: "quotation",
      invoices: "order management",
      designers: "staff",
      "fashion-gallery": "inventory",
      fabrics: "fabric catalogue",
      media: "website media",
      reports: "financial management",
      settings: "company profile",
      users: "staff",
      "audit-logs": "audit"
    };
    const term = terms[initialSection] || initialSection.replaceAll("-", " ");
    const target = accountNavItems.find(item => item.label.toLowerCase().includes(term))
      || (initialSection === "dashboard" || initialSection.endsWith("-dashboard") ? accountNavItems[0] : null);
    if (target) {
      initialRouteHandledRef.current = true;
      setActiveAccountSection(target.id);
      window.requestAnimationFrame(() => document.getElementById(target.id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [user?.uid, initialSection, accountNavItems]);
  useEffect(() => {
    if (!user) { setAccountNavItems([]); setAccountMenuOpen(false); return; }
    const root = portalDialogRef.current;
    if (!root) return;
    const sections = Array.from(root.querySelectorAll("section, form.staff-form")).filter(section =>
      section.querySelector("h2, h3, h4") && section.getClientRects().length
    );
    const items = sections.map((section, index) => {
      if (!section.id) section.id = "mrfop-account-section-" + index;
      const heading = section.querySelector("h2, h3, h4");
      const label = (heading?.innerText || heading?.textContent || "Account section").replace(/\\s+/g, " ").trim();
      return { id: section.id, label: label.slice(0, 58) };
    });
    setAccountNavItems(items.filter((item, index) => items.findIndex(other => other.id === item.id) === index));
  }, [user?.uid, claims.role, claims.staffRole, claims.superAdmin, orders.length, myOrders.length, appointments.length, products.length, customers.length, payments.length, trainingEnquiries.length, supportTickets.length]);

  const financeNow=new Date();
  const financeBounds=(()=>{let a=new Date(financeNow.getFullYear(),financeNow.getMonth(),1),b=new Date(financeNow.getFullYear(),financeNow.getMonth()+1,0,23,59,59,999);if(financePeriod==="today"){a=new Date();a.setHours(0,0,0,0);b=new Date();b.setHours(23,59,59,999);}else if(financePeriod==="yesterday"){a=new Date();a.setDate(a.getDate()-1);a.setHours(0,0,0,0);b=new Date(a);b.setHours(23,59,59,999);}else if(financePeriod==="week"){a=new Date();a.setDate(a.getDate()-(a.getDay()+6)%7);a.setHours(0,0,0,0);b=new Date(a);b.setDate(b.getDate()+6);b.setHours(23,59,59,999);}else if(financePeriod==="lastMonth"){a=new Date(financeNow.getFullYear(),financeNow.getMonth()-1,1);b=new Date(financeNow.getFullYear(),financeNow.getMonth(),0,23,59,59,999);}else if(financePeriod==="year"){a=new Date(financeNow.getFullYear(),0,1);b=new Date(financeNow.getFullYear(),11,31,23,59,59,999);}else if(financePeriod==="custom"){a=new Date(financeStart+"T00:00:00");b=new Date(financeEnd+"T23:59:59.999");if(!financeStart||!financeEnd||Number.isNaN(a.getTime())||Number.isNaN(b.getTime())||a>b){a=new Date(8640000000000000);b=new Date(0);}}else if(financePeriod==="all"){a=new Date(0);b=new Date(8640000000000000);}return {start:a,end:b};})();
  const financeSales=sales.filter(x=>{const d=x.createdAt?.toDate?x.createdAt.toDate():null;return d&&d>=financeBounds.start&&d<=financeBounds.end;});
  const financeExpenses=expenses.filter(x=>{const d=x.expenseDate?new Date(x.expenseDate+"T12:00:00"):null;return d&&d>=financeBounds.start&&d<=financeBounds.end;});
  const financeRevenue=financeSales.reduce((n,x)=>n+Number(x.total||0),0),financeReceived=financeSales.reduce((n,x)=>n+Number(x.amountPaid||0),0),financeCOGS=financeSales.reduce((n,x)=>n+Number(x.totalCost||0),0),financeGross=financeSales.reduce((n,x)=>n+Number(x.grossProfit??(Number(x.total||0)-Number(x.totalCost||0)),0),0),financeExpenseTotal=financeExpenses.reduce((n,x)=>n+Number(x.amount||0),0),financeNet=financeGross-financeExpenseTotal;
  const financeMethods=["Cash","Bank transfer","POS","Card","Other"].map(method=>({method,sales:financeSales.filter(x=>x.paymentMethod===method).reduce((n,x)=>n+Number(x.amountPaid||0),0),expenses:financeExpenses.filter(x=>x.method===method).reduce((n,x)=>n+Number(x.amount||0),0)}));
  const financeCategories=[...new Set(financeExpenses.map(x=>x.category||"Other"))].map(category=>({category,total:financeExpenses.filter(x=>(x.category||"Other")===category).reduce((n,x)=>n+Number(x.amount||0),0)})).sort((a,b)=>b.total-a.total);
  const financeTrend=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const key=localDateString(d);const revenue=sales.filter(x=>x.createdAt?.toDate&&localDateString(x.createdAt.toDate())===key).reduce((n,x)=>n+Number(x.total||0),0);const expense=expenses.filter(x=>x.expenseDate===key).reduce((n,x)=>n+Number(x.amount||0),0);return {label:d.toLocaleDateString("en-NG",{weekday:"short"}),revenue,expense};});
  const visibleExpenses=expenses.filter(x=>(!expenseSearch||(x.title+" "+x.note+" "+x.category).toLowerCase().includes(expenseSearch.toLowerCase()))&&(expenseCategoryFilter==="All"||x.category===expenseCategoryFilter));
  function exportFinanceCSV(){const periodLabel=financePeriod==="custom"?(financeStart+" to "+financeEnd):financePeriod;const rows=[["MR FOP FASHIONS FINANCIAL REPORT"],["Period",periodLabel],[],["Metric","NGN"],["Sales revenue",financeRevenue],["Cash received",financeReceived],["Cost of goods sold",financeCOGS],["Gross profit",financeGross],["Expenses",financeExpenseTotal],["Estimated net profit",financeNet],[],["Expense","Category","Date","Method","Amount","Note"],...financeExpenses.map(x=>[x.title,x.category,x.expenseDate,x.method,x.amount,x.note||""])];const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n");const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="MR-FOP-Financial-Report.csv";a.click();URL.revokeObjectURL(url);}
  function printFinanceReport(){const periodLabel=financePeriod==="custom"?(financeStart+" to "+financeEnd):financePeriod;const html=`<section class="doc-shell"><h1>${escapeHtml(companyProfileDraft.companyName || "MR FOP FASHIONS")}</h1><h2>Financial Report (${escapeHtml(periodLabel)})</h2><p>Revenue: ${escapeHtml(sym)}${financeRevenue.toLocaleString("en-NG")} · Gross profit: ${escapeHtml(sym)}${financeGross.toLocaleString("en-NG")} · Expenses: ${escapeHtml(sym)}${financeExpenseTotal.toLocaleString("en-NG")} · Net profit: ${escapeHtml(sym)}${financeNet.toLocaleString("en-NG")}</p><table><thead><tr><th>Expense</th><th>Category</th><th>Date</th><th>Method</th><th class="num">Amount</th></tr></thead><tbody>${financeExpenses.map(x=>`<tr><td>${escapeHtml(x.title)}</td><td>${escapeHtml(x.category)}</td><td>${escapeHtml(x.expenseDate)}</td><td>${escapeHtml(x.method)}</td><td class="num">${escapeHtml(sym)}${Number(x.amount||0).toLocaleString("en-NG")}</td></tr>`).join("")}</tbody></table></section>`;printHtmlDocument("MR FOP Financial Report",html);}
  const filteredCustomers = customers.filter(item => [item.displayName, item.email, item.phone].some(value => (value || "").toLowerCase().includes(customerSearch.trim().toLowerCase())));
  const activeProductionCount = orders.filter(order => !["delivered", "cancelled"].includes(order.status)).length;
  const completedOrderCount = orders.filter(order => ["completed", "ready_for_collection", "dispatched", "delivered"].includes(order.status)).length;
  const verifiedOrderPaymentsTotal = payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const outstandingQuotedBalanceTotal = orders.reduce((sum, order) => {
    const quoted = Number(order.amount || 0);
    return sum + (quoted > 0 ? Math.max(0, quoted - orderPaidTotal(order)) : 0);
  }, 0);
  const newCustomerCount30Days = customers.filter(item => {
    const created = item.createdAt?.toDate ? item.createdAt.toDate() : item.createdAt instanceof Date ? item.createdAt : null;
    return created && created >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }).length;
  const pendingAppointmentCount = appointments.filter(item => ["pending", "alternative_proposed"].includes(item.status || "pending")).length;
  const pendingPaymentCount = paymentDeclarations.filter(item => item.status === "pending").length;
  const pendingTrainingCount = allTrainingEnquiries.filter(item => ["pending", "submitted"].includes(item.status || "pending")).length;
  const openSupportCount = supportTickets.filter(item => (item.status || "open") !== "closed").length;
  if (!configured) return <div className="portal-backdrop"><section ref={portalDialogRef} className="portal-card" role="dialog" aria-modal="true" aria-label="MR FOP Fashions account portal" tabIndex="-1"><button className="portal-close" onClick={onClose}><ArrowLeft/> Back to website</button><div className="portal-brand"><img className="portal-brand-logo" src={withBase("/mr-fop-app-logo.webp")} alt="MR FOP FASHIONS logo"/><span>MR FOP <b>ACCOUNT PORTAL</b></span></div><h2>Account services are being configured.</h2><p>Firebase authentication has not been connected yet. The public website remains available. The administrator must complete the Firebase setup before customers can register or sign in.</p><p className="portal-hint">No passwords or personal information should be submitted until this setup is complete.</p></section></div>;

  return <div className="portal-backdrop"><section ref={portalDialogRef} className="portal-card" role="dialog" aria-modal="true" aria-label="MR FOP Fashions account portal" tabIndex="-1">
    <button className="portal-close" onClick={onClose}><ArrowLeft/> Back to website</button>
    <div className="portal-brand"><img className="portal-brand-logo" src={withBase("/mr-fop-app-logo.webp")} alt="MR FOP FASHIONS logo"/><span>MR FOP <b>ACCOUNT PORTAL</b></span></div>
    {loading ? <p>Checking your account…</p> : user ? <>
      <div className="portal-welcome"><span className="portal-avatar"><UserRound/></span><div><small>WELCOME</small><h2>{user.displayName || user.email}</h2><p>{user.email}</p></div></div>
      {!user.emailVerified && <div className="verification-panel"><strong>Email verification pending</strong><p>We sent a verification link to <b>{user.email}</b>. Check your inbox and spam folder. Open the link, then return here and refresh your status.</p><div className="verification-actions"><button type="button" onClick={resendVerification} disabled={busy}>{busy ? "Please wait…" : "Resend verification email"}</button><button type="button" onClick={refreshVerification} disabled={busy}>I've verified — refresh</button></div></div>}
      {user.emailVerified && <div className="verification-confirmed">Email address verified</div>}
      {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
      <div className="portal-role"><ShieldCheck/><span>{claims.superAdmin ? "Super Administrator" : claims.staffRole ? "Staff · " + claims.staffRole : "Customer account"}</span></div>
      <h3 className="dashboard-title">{claims.superAdmin ? "Administration overview" : claims.staffRole ? "Staff workspace" : "My customer dashboard"}</h3>
      <div className="account-navigation">
        <button type="button" className="account-menu-toggle" aria-expanded={accountMenuOpen} aria-controls="account-section-menu" onClick={() => setAccountMenuOpen(open => !open)}>
          {accountMenuOpen ? <X size={19}/> : <Menu size={19}/>}
          <span>{accountMenuOpen ? "Close account menu" : "Browse account sections"}</span>
          <small>{accountNavItems.length} sections</small>
        </button>
        {accountMenuOpen && <nav id="account-section-menu" className="account-section-menu" aria-label="Account sections">
          {accountNavItems.map(item => <button type="button" key={item.id} className={activeAccountSection === item.id ? "active" : ""} onClick={() => {
            setActiveAccountSection(item.id);
            setAccountMenuOpen(false);
            document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}><span>{item.label}</span><ChevronRight size={15}/></button>)}
        </nav>}
      </div>
      {!claims.staffRole && !claims.superAdmin && <div className="dashboard-grid customer-dashboard-summary">
        <article className="dashboard-tile"><strong>{myOrders.length}</strong><span>Orders on your account</span><small>My Orders</small></article>
        <article className="dashboard-tile"><strong>{appointments.length}</strong><span>Appointment requests</span><small>My Appointments</small></article>
        <article className="dashboard-tile"><strong>{payments.length}</strong><span>Payment transactions</span><small>My Payments</small></article>
        <article className="dashboard-tile"><strong>{products.filter(item=>item.active!==false).length}</strong><span>Products available to browse</span><small>Product Catalogue</small></article>
      </div>}
      {claims.staffRole === "finance" && <div className="dashboard-grid staff-dashboard-summary" aria-label="Finance officer overview">
        <article className="dashboard-tile"><strong>{pendingPaymentCount}</strong><span>Transfer declarations awaiting review</span><small>Payment verification</small></article>
        <article className="dashboard-tile"><strong>{payments.length}</strong><span>Payment ledger entries</span><small>Payment history</small></article>
        <article className="dashboard-tile"><strong>₦{financeRevenue.toLocaleString("en-NG")}</strong><span>POS sales revenue in selected period</span><small>Financial report</small></article>
        <article className="dashboard-tile"><strong>₦{financeExpenseTotal.toLocaleString("en-NG")}</strong><span>Recorded expenses in selected period</span><small>Expense history</small></article>
      </div>}
      {(claims.superAdmin || ["manager", "sales", "tailor"].includes(claims.staffRole)) && <div className="dashboard-grid staff-dashboard-summary" aria-label="Fashion operations overview">
        {claims.superAdmin && <article className="dashboard-tile"><strong>{customers.length}</strong><span>Registered customers</span><small>Customer directory</small></article>}
        {claims.superAdmin && <article className="dashboard-tile"><strong>{newCustomerCount30Days}</strong><span>New customers · last 30 days</span><small>Customer growth</small></article>}
        <article className="dashboard-tile"><strong>{orders.length}</strong><span>Total accessible orders</span><small>Order management</small></article>
        {claims.superAdmin && <article className="dashboard-tile"><strong>{completedOrderCount}</strong><span>Completed / delivered orders</span><small>Order fulfilment</small></article>}
        {claims.superAdmin && <article className="dashboard-tile"><strong>₦{verifiedOrderPaymentsTotal.toLocaleString("en-NG")}</strong><span>Verified customer-order payments</span><small>Payment ledger · not POS revenue</small></article>}
        {claims.superAdmin && <article className="dashboard-tile"><strong>₦{outstandingQuotedBalanceTotal.toLocaleString("en-NG")}</strong><span>Outstanding quoted balances</span><small>Orders with a confirmed amount</small></article>}
        <article className="dashboard-tile"><strong>{activeProductionCount}</strong><span>Orders not yet delivered</span><small>Production pipeline</small></article>
        <article className="dashboard-tile"><strong>{pendingAppointmentCount}</strong><span>Appointments awaiting action</span><small>Scheduling</small></article>
        {claims.superAdmin && <article className="dashboard-tile"><strong>{pendingPaymentCount}</strong><span>Transfer declarations pending review</span><small>Finance verification</small></article>}
        {claims.superAdmin && <article className="dashboard-tile"><strong>{pendingTrainingCount}</strong><span>Training enquiries awaiting review</span><small>Fashion Institute</small></article>}
        <article className="dashboard-tile"><strong>{openSupportCount}</strong><span>Support requests not closed</span><small>Customer care</small></article>
      </div>}
      {!claims.superAdmin && !claims.staffRole && <> 
      <section className="customer-management customer-notifications">
        <div className="customer-management-heading"><div><h3>Account &amp; order notifications</h3><p>Updates about production, quotations, payments, appointments, support requests and Fashion Institute enquiries</p></div><button type="button" onClick={markAllCustomerNotificationsRead} disabled={busy || !customerNotifications.some(item => !item.readAt)}>Mark all as read</button></div>
        {customerNotifications.length ? <><div className="customer-notification-list">{customerNotifications.slice(0, notificationLimit).map(item=><article className={`customer-notification ${item.readAt ? "is-read" : "is-unread"}`} key={item.id}><div><strong>{item.title || "Order update"}</strong><small>{item.orderNumber ? "Order " + item.orderNumber : item.supportTicketId ? "Support request " + item.supportTicketId : "Account update"} · {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : "Recently"}</small><p>{item.message}</p></div>{!item.readAt && <button type="button" onClick={()=>markCustomerNotificationRead(item)}>Mark read</button>}</article>)}</div>{customerNotifications.length > notificationLimit && <button type="button" className="portal-secondary-action" onClick={() => setNotificationLimit(limit => limit + 20)}>Show older notifications ({customerNotifications.length - notificationLimit} remaining)</button>}</> : <p className="staff-empty">You have no notifications yet. Important account and service updates will appear here.</p>}
      </section>
      <section className="customer-management customer-self-service">
        <div className="customer-management-heading"><div><h3>My Profile</h3><p>Keep your contact information up to date</p></div><button type="button" onClick={loadMyProfile} disabled={profileLoading}>{profileLoading ? "Loading…" : "Refresh profile"}</button></div>
        <form className="portal-form" onSubmit={saveMyProfile}>
          <label>Full name<input required value={profileForm.displayName} onChange={e=>setProfileForm({...profileForm,displayName:e.target.value})}/></label>
          <label>Email address<input type="email" value={user.email || ""} disabled/></label>
          <label>Phone number<input value={profileForm.phone} onChange={e=>setProfileForm({...profileForm,phone:e.target.value})} placeholder="Your contact number"/></label>
          <label>Address<textarea value={profileForm.address} onChange={e=>setProfileForm({...profileForm,address:e.target.value})} placeholder="Your delivery or contact address"/></label>
          <button className="portal-submit" disabled={busy || profileLoading}>{busy ? "Saving…" : "Save my profile"}</button>
          <button type="button" className="portal-secondary-action" onClick={exportMyData} disabled={busy}>Download a copy of my customer data</button>
          <p className="portal-hint">Your export may contain private contact details, orders, payments and body measurements. Keep it somewhere secure.</p>
        </form>
      </section>
      </>}
      {!claims.superAdmin && !claims.staffRole && <section className="customer-management customer-self-service">
        <div className="customer-management-heading"><div><h3>Request a Custom Order</h3><p>Send your garment requirements for review and quotation</p></div>{portalBasket.length > 0 && <button type="button" onClick={transferPortalBasketToOrder}>Load order basket ({cartSummary(portalBasket).totalCount})</button>}</div>
        <form id="customer-order-request" className="portal-form" onSubmit={submitCustomerOrder}>
          <label>Garment category<select value={customerOrderForm.category} onChange={e=>setCustomerOrderForm({...customerOrderForm,category:e.target.value})}>{(businessConfig.clothingCategories || ["Men’s clothing"]).map(cat=><option key={cat}>{cat}</option>)}<option>Corporate or institutional uniforms</option><option>Industrial or group tailoring</option><option>Other custom request</option></select></label>
          <label>What would you like us to make?<input required maxLength="120" value={customerOrderForm.item} onChange={e=>setCustomerOrderForm({...customerOrderForm,item:e.target.value})} placeholder="e.g. Two-piece senator outfit"/></label>
          <label>Fabric preference (optional)<input maxLength="100" value={customerOrderForm.fabric} onChange={e=>setCustomerOrderForm({...customerOrderForm,fabric:e.target.value})} placeholder="Fabric type or 'please advise'"/></label>
          <label>Preferred colour (optional)<input maxLength="80" value={customerOrderForm.colour} onChange={e=>setCustomerOrderForm({...customerOrderForm,colour:e.target.value})} placeholder="e.g. Navy blue"/></label>
          <label>Quantity<input type="number" min="1" max="50" step="1" required value={customerOrderForm.quantity} onChange={e=>setCustomerOrderForm({...customerOrderForm,quantity:e.target.value})}/></label>
          <label>Measurement arrangement<select value={customerOrderForm.measurementMethod} onChange={e=>setCustomerOrderForm({...customerOrderForm,measurementMethod:e.target.value})}><option>I need a measurement appointment</option><option>I have measurements to discuss</option><option>Use my previously saved measurements</option></select></label>
          <label>Preferred completion date (request only)<input type="date" min={localDateString()} value={customerOrderForm.preferredDate} onChange={e=>setCustomerOrderForm({...customerOrderForm,preferredDate:e.target.value})}/></label>
          <label>Collection or delivery<select value={customerOrderForm.deliveryMethod} onChange={e=>setCustomerOrderForm({...customerOrderForm,deliveryMethod:e.target.value})}><option>Collection at the studio</option><option>Delivery arrangement required</option><option>To be discussed</option></select></label>
          <label>Additional instructions<textarea maxLength="1500" rows="4" value={customerOrderForm.instructions} onChange={e=>setCustomerOrderForm({...customerOrderForm,instructions:e.target.value})} placeholder="Style details, occasion, fitting needs or other instructions"/></label>
          <p className="portal-hint">This is an order request, not a confirmed order. The price, deposit and completion date will be confirmed by MR FOP after review.</p>
          <button className="portal-submit" disabled={busy}>{busy ? "Submitting request…" : "Submit custom order request"}</button>
        </form>
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="customer-management customer-self-service">
        <div className="customer-management-heading"><div><h3>My Measurements</h3><p>Save fitting measurements for your account. Values are stored consistently in centimetres.</p></div><button type="button" onClick={loadMeasurements} disabled={measurementsLoading}>{measurementsLoading ? "Loading…" : "Refresh measurements"}</button></div>
        <AIMeasurementAssistant garmentType={measurementForm.garmentType} onApplyEstimates={(estimates)=>setMeasurementForm(current=>({ ...current, ...estimates, unit:"cm", notes:[current.notes, "AI pose estimates (not tape-measured): "+Object.entries(estimates).map(([key,value])=>key+" "+value+" cm").join(", ")+". Confirm every value with a flexible tape and obtain designer verification."].filter(Boolean).join("\n") }))} />
        <form id="measurement-manual-entry" className="portal-form inventory-form" onSubmit={saveMeasurement}>
          <label>Profile name<input value={measurementForm.profileName} maxLength={60} onChange={e=>setMeasurementForm({...measurementForm,profileName:e.target.value})} placeholder="e.g. Office shirt measurements"/></label>
          <label>Garment profile<select value={measurementForm.garmentType} onChange={e=>setMeasurementForm({...measurementForm,garmentType:e.target.value})}>{Object.keys(MEASUREMENT_PROFILES).map(type=><option key={type}>{type}</option>)}</select></label>
          <label>Measurement unit<select value={measurementForm.unit} onChange={e=>setMeasurementForm({...measurementForm,unit:e.target.value})}><option value="cm">Centimetres (cm)</option><option value="in">Inches (in)</option></select></label>
          <div className="measurement-grid">{(MEASUREMENT_PROFILES[measurementForm.garmentType] || MEASUREMENT_PROFILES["General body profile"]).map(([key,label])=><label key={key}>{label} ({measurementForm.unit})<input type="number" min="0.1" step="0.1" value={measurementForm[key] || ""} onChange={e=>setMeasurementForm({...measurementForm,[key]:e.target.value})} placeholder={measurementForm.unit}/></label>)}</div>
          {(businessConfig.customMeasurementFields || []).length > 0 && <div className="measurement-grid">{businessConfig.customMeasurementFields.map(field=><label key={field}>{field} ({measurementForm.unit} / fit)<input maxLength={60} value={measurementForm.customFields?.[field] || ""} onChange={e=>setMeasurementForm(current=>({...current,customFields:{...(current.customFields||{}),[field]:e.target.value}}))} placeholder={`Enter ${field.toLowerCase()}`}/></label>)}</div>}
          {getMeasurementWarnings(measurementForm).length > 0 && <aside className="measurement-warning" role="status"><strong>Please double-check these entries</strong><ul>{getMeasurementWarnings(measurementForm).map((warning,index)=><li key={index}>{warning}</li>)}</ul><small>These are broad data-entry checks, not body-size standards. You may continue, but a designer should verify every measurement.</small></aside>}
          <MeasurementGuide garmentType={measurementForm.garmentType} />

          <p className="portal-hint">Enter measurements with a flexible tape measure. Keep the tape comfortably fitted, not tight. A designer should confirm measurements before garment production.</p>
          <button type="button" onClick={()=>{setAppointmentForm(current=>({...current,service:(businessConfig.appointmentTypes.find(t=>/measure/i.test(t))||businessConfig.appointmentTypes[0]),purpose:`Please verify my ${measurementForm.garmentType.toLowerCase()} measurements${measurementForm.profileName.trim() ? ` (${measurementForm.profileName.trim()})` : ""} in person.`}));document.getElementById("customer-appointments")?.scrollIntoView({behavior:"smooth",block:"start"});setMessage("Choose your preferred date and time in the appointment form. The team must confirm the booking.");}}>Request in-person measurement verification</button>
          <label>Notes<textarea value={measurementForm.notes} onChange={e=>setMeasurementForm({...measurementForm,notes:e.target.value})} placeholder="Optional fitting notes"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : editingMeasurementId ? "Update measurement profile" : "Save measurement profile"}</button>
          {editingMeasurementId && <button type="button" className="portal-submit secondary" disabled={busy} onClick={cancelMeasurementEdit}>Cancel editing</button>}
        </form>
        {measurementsLoading ? <p className="staff-empty">Loading your measurements…</p> : measurements.length ? <div className="measurement-list">{measurements.map(item=><article className="appointment-card" key={item.id}><strong>{item.profileName || item.garmentType || "Saved measurements"}</strong><span>{item.garmentType || "General profile"} · {item.entrySource === "designer" ? "Recorded by MR FOP" : "Submitted by you"} · {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString("en-NG") : "Date not available"} · centimetres</span><p><strong>Review status:</strong> {item.verificationStatus === "verified" ? "Verified by designer" : item.verificationStatus === "revision-needed" ? "Revision requested" : "Awaiting designer review"}</p>{item.verificationNote && <p><strong>Designer feedback:</strong> {item.verificationNote}</p>}<div className="measurement-values">{ALL_MEASUREMENT_FIELDS.filter(key=>item[key]!==null&&item[key]!==undefined&&item[key]!=="").map(key=><span key={key}>{key.replace(/[A-Z]/g," $&").replace(/^./,c=>c.toUpperCase())}: {item[key]} cm</span>)}{Object.entries(item.customFields || {}).filter(([,v])=>v!==null&&v!==undefined&&String(v).trim()!=="").map(([k,v])=><span key={k}>{k}: {v}</span>)}</div>{item.notes&&<p>{item.notes}</p>}{item.entrySource !== "designer" && <div className="row-actions"><button type="button" disabled={busy} onClick={()=>editMeasurementProfile(item)}>Edit profile</button><button type="button" disabled={busy} onClick={()=>deleteMeasurementProfile(item)}>Delete profile</button><button type="button" onClick={()=>reuseMeasurementProfile(item)}>Reuse as new profile</button></div>}<MeasurementHistory measurement={item} fieldKeys={ALL_MEASUREMENT_FIELDS} user={user} claims={claims} customerName={profileForm.displayName || user.displayName || ""} onChanged={loadMeasurements}/></article>)}</div> : <p className="staff-empty">You have not saved any measurements yet.</p>}
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="customer-management customer-self-service">
        <div className="customer-management-heading"><div><h3>Fashion Institute</h3><p>Enquire about courses and practical training</p></div><button type="button" onClick={loadTrainingEnquiries} disabled={trainingLoading}>{trainingLoading ? "Loading…" : "Refresh enquiries"}</button></div>
        <form className="portal-form appointment-form" onSubmit={submitTrainingEnquiry}>
          <h4>Submit a training enquiry</h4>
          <label>Course of interest<select value={trainingForm.course} onChange={e=>setTrainingForm({...trainingForm,course:e.target.value})}><option>Fashion Design</option><option>Fashion Illustration</option><option>Pattern Drafting</option><option>Garment Construction</option><option>Fashion Business</option><option>Other</option></select></label>
          <label>Training option<select value={trainingForm.mode} onChange={e=>setTrainingForm({...trainingForm,mode:e.target.value})}><option>Onsite practical training</option><option>Online training</option><option>Weekend classes</option><option>One-to-one coaching</option></select></label>
          <label>Additional information<textarea value={trainingForm.message} onChange={e=>setTrainingForm({...trainingForm,message:e.target.value})} placeholder="Tell us about your goals or questions"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Submitting…" : "Send training enquiry"}</button>
        </form>
        {trainingLoading ? <p className="staff-empty">Loading your enquiries…</p> : trainingEnquiries.length ? <div className="appointment-list">{trainingEnquiries.map(item=><article className="appointment-card" key={item.id}><strong>{item.course}</strong><span>{item.mode}</span>{item.message&&<p>{item.message}</p>}<span className="appointment-status-text">Status: {item.status || "pending"}</span></article>)}</div> : <p className="staff-empty">You have not submitted a training enquiry yet.</p>}
      </section>}
      {(claims.superAdmin || ["manager", "sales", "tailor"].includes(claims.staffRole)) && <section className="order-management">
        <div className="customer-management-heading"><div><h3>Order Management</h3><p>Create orders and monitor production and payment</p></div><button type="button" onClick={loadOrders} disabled={ordersLoading}>{ordersLoading ? "Loading…" : "Refresh orders"}</button></div>
        {claims.superAdmin && <form className="portal-form order-create-form" onSubmit={createOrder}>
          <h4>Create a new order</h4>
          <label>Customer<select required value={orderForm.customerUid} onChange={e=>setOrderForm({...orderForm,customerUid:e.target.value})}><option value="">Select a registered customer</option>{customers.map(customer=><option key={customer.uid} value={customer.uid}>{customer.displayName || customer.email} — {customer.email}</option>)}</select></label>
          <label>Item / service<input required value={orderForm.item} onChange={e=>setOrderForm({...orderForm,item:e.target.value})} placeholder="e.g. Custom dress, suit"/></label>
          <label>Order description<textarea value={orderForm.description} onChange={e=>setOrderForm({...orderForm,description:e.target.value})} placeholder="Style, fabric, colour, instructions…"/></label>
          <label>Order amount ({sym})<input type="number" min="0" step="0.01" required value={orderForm.amount} onChange={e=>setOrderForm({...orderForm,amount:e.target.value})} placeholder="0.00"/></label>
          <label>Expected delivery date<input type="date" value={orderForm.dueDate} onChange={e=>setOrderForm({...orderForm,dueDate:e.target.value})}/></label>
          <button className="portal-submit" disabled={busy || customers.length===0}>{busy ? "Saving…" : "Create order"}</button>
        </form>}
        {ordersLoading ? <p className="staff-empty">Loading orders…</p> : orders.length ? <div className="order-list">{orders.map(order=><article className="order-card" key={order.id}>
          <div className="order-card-top"><div><strong>{order.orderNumber || order.id}</strong><span>{order.customerName || order.customerEmail || "Customer"}</span></div><b>{order.paymentStatus === "unquoted" || order.amount === undefined ? "Awaiting quotation" : sym + Number(order.amount || 0).toLocaleString("en-NG")}</b></div>
          <p>{order.item || "Order item"}{order.description ? " — " + order.description : ""}</p>
          {claims.superAdmin && <div className="appointment-assignment-form"><label>Assigned fashion designer<select value={orderDesignerEdits[order.id] ?? order.assignedDesignerUid ?? ""} disabled={busy} onChange={e=>setOrderDesignerEdits(current=>({...current,[order.id]:e.target.value}))}><option value="">Unassigned</option>{staffMembers.filter(member=>member.role==="tailor").map(member=><option key={member.uid} value={member.uid}>{member.displayName || member.name || member.email || member.uid}</option>)}</select></label><button type="button" disabled={busy || (orderDesignerEdits[order.id] ?? order.assignedDesignerUid ?? "") === (order.assignedDesignerUid || "")} onClick={()=>assignOrderDesigner(order)}>Save designer assignment</button></div>}
          {order.assignedDesignerName && <p><strong>Assigned designer:</strong> {order.assignedDesignerName}</p>}
          <div className="order-meta"><span>Expected delivery: {order.dueDate ? new Date(order.dueDate + "T00:00:00").toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "Not yet confirmed"}</span><span>Payment: {order.paymentStatus || "unpaid"}</span></div>{order.amount !== undefined && <div className="order-financial-summary"><span>Paid: <b>{sym}{orderPaidTotal(order).toLocaleString("en-NG")}</b></span><span>Balance: <b>{sym}{Math.max(0,Number(order.amount||0)-orderPaidTotal(order)).toLocaleString("en-NG")}</b></span><button type="button" onClick={()=>printOrderQuotation(order)}>Print quotation</button><button type="button" onClick={()=>printOrderInvoice(order)}>Print order invoice</button></div>}
          {canManageCRM && (order.paymentStatus === "unquoted" || order.amount === undefined || order.quotationStatus === "declined") && <div className="order-quotation-editor"><strong>Prepare customer quotation</strong><div className="quotation-line-items"><strong>Quotation breakdown</strong>{QUOTE_LINE_ITEMS.map((label,index)=><label key={label}>{label} ({sym})<input type="number" min="0" step="0.01" value={(quoteEdits[order.id]?.items || quotationItemsFor(order).map(line=>String(line.amount||"")))[index]} onChange={e=>updateQuotationLine(order,index,e.target.value)}/></label>)}<div className="quote-extra-fields"><label>Approved discount ({sym})<input type="number" min="0" step="0.01" value={quoteEdits[order.id]?.discount ?? order.quoteDiscount ?? "0"} onChange={e=>setQuoteEdits(c=>({...c,[order.id]:{...c[order.id],discount:e.target.value}}))}/></label><label>Minimum deposit ({sym})<input type="number" min="0" step="0.01" value={quoteEdits[order.id]?.depositRequired ?? (order.depositRequired ?? "")} onChange={e=>setQuoteEdits(c=>({...c,[order.id]:{...c[order.id],depositRequired:e.target.value}}))} placeholder={`Default ${businessConfig.businessRules?.defaultDepositPercent ?? 50}%`}/></label><label>Payment deadline<input type="date" value={quoteEdits[order.id]?.paymentDeadline ?? order.paymentDeadline ?? ""} onChange={e=>setQuoteEdits(c=>({...c,[order.id]:{...c[order.id],paymentDeadline:e.target.value}}))}/></label></div><p>Calculated total: <b>{sym}{Math.max(0,(quoteEdits[order.id]?.items || quotationItemsFor(order).map(line=>String(line.amount||""))).reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0) - Math.max(0, Number(quoteEdits[order.id]?.discount ?? order.quoteDiscount ?? 0))).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></p></div><label>Quotation notes<textarea value={quoteEdits[order.id]?.note ?? order.quotationNote ?? ""} onChange={e=>setQuoteEdits(current=>({...current,[order.id]:{...current[order.id],note:e.target.value}}))} placeholder="Fabric, fittings, deposit terms and scope"/></label><label>Terms &amp; conditions (optional)<input maxLength={600} value={quoteEdits[order.id]?.termsNote ?? order.termsNote ?? ""} onChange={e=>setQuoteEdits(current=>({...current,[order.id]:{...current[order.id],termsNote:e.target.value}}))} placeholder="e.g. Production commences upon deposit confirmation"/></label><button type="button" disabled={busy} onClick={()=>sendOrderQuotation(order)}>Send quotation</button></div>}
          {order.referenceDesigns?.length > 0 && <div className="production-history"><strong>Customer reference designs</strong>{order.referenceDesigns.map(file=><p key={file.id}><a href={file.driveUrl} target="_blank" rel="noreferrer">{file.fileName}</a> · {(file.size/1024/1024).toFixed(1)} MB</p>)}</div>}{order.progressUpdates?.length > 0 && <div className="production-photo-gallery"><strong>Production updates</strong><div className="production-photo-grid">{order.progressUpdates.map(photo=><figure key={photo.id}><a href={photo.photoUrl} target="_blank" rel="noreferrer">{photo.mediaType === "video" || String(photo.contentType || "").startsWith("video/") ? <iframe src={photo.drivePreviewUrl || photo.previewUrl} title={photo.caption || "Production progress video"} allow="autoplay; encrypted-media" allowFullScreen loading="lazy"/> : <img src={photo.previewUrl || photo.photoUrl} alt={photo.caption || photo.stageLabel || "Production progress"} loading="lazy"/>}</a><figcaption><b>{photo.stageLabel || productionStageLabel(photo.stage)}</b>{photo.caption && <p>{photo.caption}</p>}<small>{photo.createdAt?.toDate ? photo.createdAt.toDate().toLocaleString("en-NG") : "Recently added"} · {photo.uploadedByName || "Production team"}</small></figcaption></figure>)}</div></div>}{order.events?.length > 0 && <div className="production-history"><strong>Production history</strong>{order.events.map((event,index)=><div className="production-history-event" key={event.id || index}><span>{event.stageLabel || productionStageLabel(event.toStatus)}</span>{event.stageNote && <p>{event.stageNote}</p>}<small>{event.createdAt?.toDate ? event.createdAt.toDate().toLocaleString("en-NG") : "Date pending"} · {event.changedByName || "Team"}</small></div>)}</div>}
          {canUpdateProduction ? <div className="order-controls">{claims.superAdmin && <><label>Expected delivery date<input type="date" value={deliveryDateEdits[order.id] ?? order.dueDate ?? ""} disabled={busy} onChange={e=>setDeliveryDateEdits(current=>({...current,[order.id]:e.target.value}))}/></label><button type="button" disabled={busy || (deliveryDateEdits[order.id] ?? order.dueDate ?? "") === (order.dueDate ?? "")} onClick={()=>updateOrder(order.id,{dueDate:deliveryDateEdits[order.id] || ""})}>Save delivery date</button></>}{(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <label className="production-photo-upload">Add production photo or video (JPG, PNG, WebP, MP4, WebM, MOV; images 20 MB, videos 100 MB)<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" disabled={busy} onChange={e=>{uploadProductionPhoto(order,e.target.files?.[0]);e.target.value="";}}/></label>}<label>Production stage<select value={order.status || "received"} disabled={busy} onChange={e=>updateOrder(order.id,{status:e.target.value})}>{PRODUCTION_STAGES.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>{claims.superAdmin && <label>Payment status<select value={order.paymentStatus || "unpaid"} disabled={busy} onChange={e=>updateOrder(order.id,{paymentStatus:e.target.value})}><option value="unpaid">Unpaid</option><option value="awaiting_customer_approval">Awaiting quotation approval</option><option value="deposit_paid">Deposit paid</option><option value="part_paid">Part paid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>}</div> : <div className="order-meta"><span>Status: {productionStageLabel(order.status)}</span></div>}
        </article>)}</div> : <p className="staff-empty">No orders have been created yet.</p>}
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="order-management"><div className="customer-management-heading"><div><h3>My Orders</h3><p>Track your orders and payment status</p></div></div>{myOrders.length ? myOrders.map(order=><article className="order-card" key={order.id}><div className="order-card-top"><strong>{order.orderNumber || order.id}</strong><b>{order.paymentStatus === "unquoted" || order.amount === undefined ? "Awaiting quotation" : sym + Number(order.amount || 0).toLocaleString("en-NG")}</b></div><p>{order.item || "Order"}{order.description ? " — " + order.description : ""}</p><div className="order-meta"><span>Status: {productionStageLabel(order.status)}</span><span>Payment: {String(order.paymentStatus || "unpaid").replaceAll("_"," ")}</span><span>Delivery: {order.dueDate || "Not set"}</span></div>{order.amount !== undefined && <div className="order-financial-summary"><span>Paid: <b>{sym}{orderPaidTotal(order).toLocaleString("en-NG")}</b></span><span>Outstanding: <b>{sym}{Math.max(0,Number(order.amount||0)-orderPaidTotal(order)).toLocaleString("en-NG")}</b></span>{["sent", "accepted"].includes(order.quotationStatus) && <button type="button" onClick={()=>printOrderQuotation(order)}>Print quotation</button>}{order.quotationStatus === "accepted" && <button type="button" onClick={()=>printOrderInvoice(order)}>Print order invoice</button>}</div>}
          {order.status === "delivered" && <div className="order-review-panel"><strong>Share your experience</strong>{myProductReviews.some(item=>item.orderId===order.id) ? <p>Your review status: {myProductReviews.find(item=>item.orderId===order.id).status || "pending moderation"}</p> : <form className="portal-form" onSubmit={e=>{e.preventDefault();submitOrderReview(order);}}><label>Rating<select value={(reviewDrafts[order.id] || {rating:"5"}).rating} onChange={e=>setReviewDrafts(current=>({...current,[order.id]:{...(current[order.id]||{rating:"5",comment:""}),rating:e.target.value}}))}><option value="5">5 — Excellent</option><option value="4">4 — Very good</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Poor</option></select></label><label>Your review<textarea maxLength={1000} minLength={10} value={(reviewDrafts[order.id] || {comment:""}).comment} onChange={e=>setReviewDrafts(current=>({...current,[order.id]:{...(current[order.id]||{rating:"5",comment:""}),comment:e.target.value}}))} placeholder="Tell us about your experience (10–1,000 characters)"/></label><button className="portal-submit" disabled={busy}>Submit review for moderation</button></form>}</div>}
                    <div className="order-progress" aria-label={`Production stage ${productionStageProgress(order.status).current} of ${productionStageProgress(order.status).total}`}><div className="order-progress-heading"><strong>Production progress</strong><span>Stage {productionStageProgress(order.status).current} of {productionStageProgress(order.status).total}</span></div><div className="order-progress-track"><span style={{width:`${productionStageProgress(order.status).percent}%`}}/></div><small>{productionStageProgress(order.status).percent}% of the listed production stages reached. The team will update this as work progresses.</small></div>{order.events?.length > 0 && <div className="production-history"><strong>Production history</strong>{order.events.map((event,index)=><div className="production-history-event" key={event.id || index}><span>{event.stageLabel || productionStageLabel(event.toStatus)}</span>{event.stageNote && <p>{event.stageNote}</p>}<small>{event.createdAt?.toDate ? event.createdAt.toDate().toLocaleString("en-NG") : "Date pending"}</small></div>)}</div>}{order.quotationStatus === "sent" && <div className="order-quotation-customer"><strong>Quotation: {sym}{Number(order.amount || 0).toLocaleString("en-NG")}</strong>{Array.isArray(order.quotationItems) && <div className="customer-quotation-breakdown"><strong>Quotation breakdown</strong>{order.quotationItems.filter(line=>Number(line.amount)>0).map((line,index)=><div key={line.label||index}><span>{line.label}</span><b>{sym}{Number(line.amount).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>)}{Number(order.quoteDiscount||0) > 0 && <div><span>Discount</span><b>− {sym}{Number(order.quoteDiscount).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>}<div className="quotation-total"><span>Total</span><b>{sym}{Number(order.amount||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>{Number(order.depositRequired||0) > 0 && <div><span>Minimum deposit</span><b>{sym}{Number(order.depositRequired).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>}</div>}{order.quotationNote&&<p>{order.quotationNote}</p>}{order.termsNote&&<p><small>{order.termsNote}</small></p>}<p>Please review and respond to this quotation.</p><button type="button" disabled={busy} onClick={()=>respondToQuotation(order,"accepted")}>Accept quotation</button><button type="button" disabled={busy} onClick={()=>respondToQuotation(order,"declined")}>Decline quotation</button></div>}{order.referenceDesigns?.length > 0 && <div className="production-history"><strong>Your reference designs</strong>{order.referenceDesigns.map(file=><p key={file.id}><a href={file.driveUrl} target="_blank" rel="noreferrer">{file.fileName}</a></p>)}</div>}<label className="production-photo-upload">Upload reference design (JPG, PNG, WebP or PDF; maximum 15 MB)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={e=>{uploadCustomerReference(order,e.target.files?.[0]);e.target.value="";}}/></label>{order.quotationStatus && <span className="appointment-status-text">Quotation status: {order.quotationStatus}</span>}</article>) : <p className="staff-empty">You don't have any orders yet.</p>}</section>}
      <section className="appointment-management">
        <div className="customer-management-heading"><div><h3>{claims.superAdmin || claims.staffRole ? "Appointment Management" : "My Appointments"}</h3><p>Book measurements, fittings and consultations</p></div><div className="appointment-admin-actions"><button type="button" onClick={loadAppointments} disabled={appointmentsLoading || busy}>{appointmentsLoading ? "Loading…" : "Refresh"}</button>{claims.superAdmin && <button type="button" onClick={reconcileConfirmedAppointmentSlots} disabled={appointmentsLoading || busy}>Reconcile & secure slots</button>}</div></div>
        {(claims.superAdmin || claims.staffRole) && <AppointmentCalendar appointments={appointments} />}
        {!claims.staffRole && !claims.superAdmin && <form id="customer-appointments" className="portal-form appointment-form" onSubmit={bookAppointment}>
          <h4>Request an appointment</h4>
          <label>Appointment type<select value={appointmentForm.service} onChange={e=>setAppointmentForm({...appointmentForm,service:e.target.value})}>{businessConfig.appointmentTypes.map(t=><option key={t}>{t}</option>)}</select></label>
          <label>Preferred date<input type="date" min={localDateString()} required value={appointmentForm.appointmentDate} onChange={e=>setAppointmentForm({...appointmentForm,appointmentDate:e.target.value})}/></label>
          <label>Preferred time<input type="time" required value={appointmentForm.appointmentTime} onChange={e=>setAppointmentForm({...appointmentForm,appointmentTime:e.target.value})}/></label>
          <label>Additional details<textarea value={appointmentForm.purpose} onChange={e=>setAppointmentForm({...appointmentForm,purpose:e.target.value})} placeholder="Tell us what you need…"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Submitting…" : "Request appointment"}</button>
        </form>}
        {appointmentsLoading ? <p className="staff-empty">Loading appointments…</p> : appointments.length ? <div className="appointment-list">{appointments.map(item=><article className="appointment-card" key={item.id}>
          <div><strong>{item.service}</strong><span>{item.customerName || item.customerEmail || "Customer"}</span></div>
          <p>{item.appointmentDate} at {item.appointmentTime}</p>{item.purpose && <p>{item.purpose}</p>}{item.assignedDesignerName && <p><strong>Assigned designer:</strong> {item.assignedDesignerName}</p>}{item.orderNumber && <p><strong>Related order:</strong> {item.orderNumber}</p>}
          {claims.superAdmin ? <><label className="appointment-status">Booking status<select value={item.status || "pending"} disabled={busy} onChange={e=>updateAppointment(item.id,e.target.value)}><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="alternative_proposed">Alternative proposed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label><div className="appointment-alternative-form appointment-assignment-form">
            <strong>Designer and order assignment</strong>
            <label>Assigned designer<select value={appointmentAssignmentEdits[item.id]?.designerUid ?? item.assignedDesignerUid ?? ""} disabled={busy} onChange={e=>setAppointmentAssignmentEdits(current=>({...current,[item.id]:{...current[item.id],designerUid:e.target.value}}))}><option value="">Unassigned</option>{staffMembers.filter(member=>member.role==="tailor").map(member=><option key={member.uid} value={member.uid}>{member.displayName || member.name || member.email || member.uid}</option>)}</select></label>
            <label>Related customer order<select value={appointmentAssignmentEdits[item.id]?.orderId ?? item.orderId ?? ""} disabled={busy} onChange={e=>setAppointmentAssignmentEdits(current=>({...current,[item.id]:{...current[item.id],orderId:e.target.value}}))}><option value="">No linked order</option>{orders.filter(order=>order.customerUid===item.customerUid).map(order=><option key={order.id} value={order.id}>{order.orderNumber || order.id} — {order.item || "Order"}</option>)}</select></label>
            <p className="portal-hint">Only active Tailor staff and orders belonging to this customer are selectable.</p>
            <button type="button" disabled={busy} onClick={()=>saveAppointmentAssignment(item)}>Save designer and order assignment</button>
          </div>
          <div className="appointment-alternative-form"><strong>Propose another date and time</strong><label>Alternative date<input type="date" min={localDateString()} value={appointmentEdits[item.id]?.proposedDate ?? item.proposedDate ?? ""} onChange={e=>setAppointmentEdits(current=>({...current,[item.id]:{...current[item.id],proposedDate:e.target.value}}))}/></label><label>Alternative time<input type="time" value={appointmentEdits[item.id]?.proposedTime ?? item.proposedTime ?? ""} onChange={e=>setAppointmentEdits(current=>({...current,[item.id]:{...current[item.id],proposedTime:e.target.value}}))}/></label><label>Message to customer<textarea value={appointmentEdits[item.id]?.adminMessage ?? item.adminMessage ?? ""} onChange={e=>setAppointmentEdits(current=>({...current,[item.id]:{...current[item.id],adminMessage:e.target.value}}))} placeholder="Explain why an alternative is suggested"/></label><button type="button" disabled={busy} onClick={()=>proposeAppointmentAlternative(item)}>Send alternative proposal</button></div></> : <><span className="appointment-status-text">Status: {String(item.status || "pending").replaceAll("_"," ")}</span>{item.status === "alternative_proposed" && <div className="appointment-alternative-proposal"><strong>Alternative time proposed</strong><p>{item.proposedDate} at {item.proposedTime}</p>{item.adminMessage&&<p>{item.adminMessage}</p>}<button type="button" disabled={busy} onClick={()=>acceptAppointmentAlternative(item)}>Accept proposed time</button></div>}{["pending", "alternative_proposed"].includes(item.status || "pending") && <button type="button" className="appointment-cancel-button" disabled={busy} onClick={()=>cancelMyAppointment(item)}>Cancel my request</button>}</>}
        </article>)}</div> : <p className="staff-empty">No appointments yet.</p>}
      </section>
      <section className="customer-management customer-self-service support-centre">
        <div className="customer-management-heading"><div><h3>{canManageSupport ? "Customer Support Centre" : "Help & Support"}</h3><p>{canManageSupport ? "Review customer enquiries and reply from the account portal." : "Send a private enquiry to the MR FOP team and check its response here."}</p></div><button type="button" onClick={loadSupportTickets} disabled={supportLoading}>{supportLoading ? "Loading…" : "Refresh requests"}</button></div>
        {canManageSupport && <div className="support-ticket-filters">
          <label>Search requests<input type="search" value={supportSearch} onChange={e=>setSupportSearch(e.target.value)} placeholder="Subject, customer, category or reference"/></label>
          <label>Filter by status<select value={supportStatusFilter} onChange={e=>setSupportStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label>
          <small>Showing {filteredSupportTickets.length} of {supportTickets.length} loaded requests.</small>
        </div>}
        {!canManageSupport && <form className="portal-form" onSubmit={submitSupportTicket}>
          <label>Enquiry category<select value={supportForm.category} onChange={e=>setSupportForm({...supportForm,category:e.target.value})}><option>Order enquiry</option><option>Appointment</option><option>Quotation or payment</option><option>Measurements or fitting</option><option>Fashion Institute</option><option>Complaint or other</option></select></label>
          <label>Subject<input required minLength="4" maxLength="120" value={supportForm.subject} onChange={e=>setSupportForm({...supportForm,subject:e.target.value})} placeholder="Briefly describe what you need help with"/></label>
          <label>Message<textarea required minLength="10" maxLength="2000" rows="4" value={supportForm.message} onChange={e=>setSupportForm({...supportForm,message:e.target.value})} placeholder="Explain your enquiry. Do not include passwords, bank PINs or card details."/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Sending…" : "Send support request"}</button>
        </form>}
        {supportLoading ? <p className="staff-empty">Loading support requests…</p> : filteredSupportTickets.length ? <div className="support-ticket-list">{filteredSupportTickets.map(ticket=><article className="support-ticket-card" key={ticket.id}>
          <div className="support-ticket-heading"><div><strong>{ticket.subject}</strong><span>{ticket.customerName || ticket.customerEmail || "Customer"} · {ticket.category}</span></div><span className={"support-ticket-status status-"+(ticket.status||"open")}>{String(ticket.status||"open").replaceAll("_"," ")}</span></div>
          <p>{ticket.message}</p>
          {ticket.staffReply && <div className="support-ticket-reply"><strong>MR FOP team response</strong><p>{ticket.staffReply}</p></div>}
          <SupportConversation ticket={ticket} user={user} canManageSupport={canManageSupport}/>
          {canManageSupport && <div className="support-ticket-actions"><label>Status<select value={ticket.status||"open"} disabled={busy} onChange={e=>updateSupportStatus(ticket,e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label><button type="button" disabled={busy} onClick={()=>replyToSupportTicket(ticket)}>{ticket.staffReply ? "Update reply" : "Reply to customer"}</button></div>}
          <small>Reference: {ticket.id}</small>
        </article>)}</div> : <p className="staff-empty">{canManageSupport ? (supportTickets.length ? "No requests match the current search or status filter." : "No customer support requests have been received.") : "You have not sent a support request yet."}</p>}
      </section>
      {(claims.superAdmin || claims.staffRole === "finance") && <section className="payment-management">
        <div className="customer-management-heading"><div><h3>Payment Management</h3><p>Record and review payments linked to customer orders</p></div><button type="button" onClick={loadPayments}>Refresh payments</button></div>
        {claims.superAdmin && <form className="portal-form payment-form" onSubmit={recordPayment}>
          <h4>Record a payment</h4>
          <label>Customer order<select required value={paymentForm.orderId} onChange={e=>setPaymentForm({...paymentForm,orderId:e.target.value})}><option value="">Select an order</option>{orders.map(order=><option key={order.id} value={order.id}>{order.orderNumber || order.id} — {order.customerName || order.customerEmail}</option>)}</select></label>
          <label>Amount received (₦)<input type="number" min="0.01" step="0.01" required value={paymentForm.amount} onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})} placeholder="0.00"/></label>
          <label>Payment method<select value={paymentForm.method} onChange={e=>setPaymentForm({...paymentForm,method:e.target.value})}>{(businessConfig.paymentMethods || ["Bank transfer", "Cash", "POS", "Card", "Other"]).map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Transaction reference<input value={paymentForm.reference} onChange={e=>setPaymentForm({...paymentForm,reference:e.target.value})} placeholder="Optional receipt/reference number"/></label>
          <label>Note<textarea value={paymentForm.note} onChange={e=>setPaymentForm({...paymentForm,note:e.target.value})} placeholder="Optional payment note"/></label>
          <button className="portal-submit" disabled={busy || orders.length===0}>{busy ? "Saving…" : "Record payment"}</button>
        </form>}
        {claims.superAdmin && <section className="payment-instructions-admin">
          <div className="customer-management-heading"><div><h3>Customer Bank Transfer Instructions</h3><p>Manage the business account details customers see before declaring a transfer</p></div></div>
          <form className="portal-form" onSubmit={savePaymentInstructions}>
            {(paymentInstructionsDraft.accounts || []).map((account, index) => <div className="payment-account-editor" key={index}>
              <strong>Bank account {index + 1}</strong>
              <label>Bank name<input maxLength="80" value={account.bankName} onChange={e=>setPaymentInstructionsDraft({...paymentInstructionsDraft,accounts:paymentInstructionsDraft.accounts.map((item,i)=>i===index?{...item,bankName:e.target.value}:item)})} placeholder="Bank name"/></label>
              <label>Registered account name<input maxLength="100" value={account.accountName} onChange={e=>setPaymentInstructionsDraft({...paymentInstructionsDraft,accounts:paymentInstructionsDraft.accounts.map((item,i)=>i===index?{...item,accountName:e.target.value}:item)})} placeholder="Confirm the exact registered name"/></label>
              <label>Account number<input inputMode="numeric" maxLength="10" value={account.accountNumber} onChange={e=>setPaymentInstructionsDraft({...paymentInstructionsDraft,accounts:paymentInstructionsDraft.accounts.map((item,i)=>i===index?{...item,accountNumber:e.target.value.replace(/\D/g,"").slice(0,10)}:item)})} placeholder="10-digit account number"/></label>
            </div>)}
            {(paymentInstructionsDraft.accounts || []).length < 2 && <button type="button" className="secondary-button" onClick={()=>setPaymentInstructionsDraft({...paymentInstructionsDraft,accounts:[...(paymentInstructionsDraft.accounts || []),{bankName:"",accountName:"",accountNumber:""}]})}>Add another bank account</button>}
            <label>Additional transfer instructions<textarea maxLength="600" value={paymentInstructionsDraft.instructions} onChange={e=>setPaymentInstructionsDraft({...paymentInstructionsDraft,instructions:e.target.value})} placeholder="Payment reference, deposit guidance or other customer instructions"/></label>
            <p className="portal-hint">Account details are hidden from customers until the bank name, 10-digit number and exact registered account name are all supplied.</p>
            <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : "Save bank instructions"}</button>
          </form>
        </section>}
        {claims.superAdmin && <section className="customer-management drive-integration-admin">
          <div className="customer-management-heading"><div><h3>Google Drive Integration</h3><p>Configure the Google OAuth Web Client ID and the shared Drive folder used for company uploads and Institute lesson files. These are identifiers, not passwords; never enter a Google client secret here.</p></div><button type="button" onClick={loadDriveIntegration}>Reload settings</button></div>
          <form className="portal-form" onSubmit={saveDriveIntegration}>
            <label>Google OAuth Web Client ID<input type="text" autoComplete="off" maxLength="200" required value={driveIntegrationDraft.clientId} onChange={e=>setDriveIntegrationDraft({...driveIntegrationDraft,clientId:e.target.value.trim()})} placeholder="000000000000-xxxxx.apps.googleusercontent.com"/></label>
            <label>Shared Google Drive folder ID<input type="text" autoComplete="off" maxLength="200" required value={driveIntegrationDraft.folderId} onChange={e=>setDriveIntegrationDraft({...driveIntegrationDraft,folderId:e.target.value.trim()})} placeholder="Google Drive folder ID"/></label>
            <p className="portal-hint">In Google Cloud Console, enable the Google Drive API and authorise https://scholar94.github.io as a JavaScript origin for this OAuth Web Client ID.</p>
            <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : "Save Google Drive settings"}</button>
          </form>
        </section>}
        {claims.superAdmin && <section className="customer-management company-profile-admin"><div className="customer-management-heading"><div><h3>Public Company Profile</h3><p>Manage the company information displayed on the public website. Bank account details remain in the separate private payment settings.</p></div><button type="button" onClick={loadCompanyProfile}>Reload profile</button></div><form className="portal-form" onSubmit={saveCompanyProfile}>
          <label>Company name<input maxLength="120" required value={companyProfileDraft.companyName} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,companyName:e.target.value})}/></label>
          <label>Telephone<input maxLength="40" required value={companyProfileDraft.phone} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,phone:e.target.value})}/></label>
          <label>WhatsApp number<input maxLength="40" value={companyProfileDraft.whatsapp} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,whatsapp:e.target.value})}/></label>
          <label>Public email<input type="email" maxLength="120" required value={companyProfileDraft.email} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,email:e.target.value})}/></label>
          <label>Business address<textarea maxLength="300" required value={companyProfileDraft.address} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,address:e.target.value})}/></label>
          <label>Opening hours<textarea maxLength="300" value={companyProfileDraft.openingHours} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,openingHours:e.target.value})}/></label>
          <label>Mission<textarea maxLength="600" value={companyProfileDraft.mission} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,mission:e.target.value})}/></label>
          <label>Vision<textarea maxLength="600" value={companyProfileDraft.vision} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,vision:e.target.value})}/></label>
          <label>Business scope<textarea maxLength="1000" value={companyProfileDraft.businessScope} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,businessScope:e.target.value})}/></label>
          <label>Company story &amp; heritage<textarea maxLength="1500" value={companyProfileDraft.companyHistory} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,companyHistory:e.target.value})} placeholder="Brand story, founding background, and milestones"/></label>
          <label>Core values<textarea maxLength="800" value={companyProfileDraft.coreValues} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,coreValues:e.target.value})} placeholder="Craftsmanship, customer satisfaction, integrity, innovation"/></label>
          <label>Brand philosophy<textarea maxLength="800" value={companyProfileDraft.brandPhilosophy} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,brandPhilosophy:e.target.value})} placeholder="What defines the MR FOP FASHIONS garment standard"/></label>
          <label>Fashion &amp; tailoring expertise<textarea maxLength="1000" value={companyProfileDraft.fashionExpertise} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,fashionExpertise:e.target.value})} placeholder="Bespoke craftsmanship, industrial tailoring, fittings & finishing"/></label>
          <label>Leadership &amp; design team summary<textarea maxLength="800" value={companyProfileDraft.leadershipInfo} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,leadershipInfo:e.target.value})} placeholder="Founder & creative leadership background"/></label>
          <label>Fashion Institute public overview<textarea maxLength="1000" value={companyProfileDraft.trainingOverview} onChange={e=>setCompanyProfileDraft({...companyProfileDraft,trainingOverview:e.target.value})} placeholder="Practical training philosophy & graduate outcomes"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : "Save public company profile"}</button>
        </form></section>}
        {(claims.superAdmin || claims.staffRole === "finance") && <section className="payment-declaration-admin">
          <div className="customer-management-heading"><div><h3>Customer Transfer Declarations</h3><p>Verify the funds in your bank independently before approving a declaration</p></div><button type="button" onClick={loadPaymentDeclarations} disabled={declarationsLoading}>{declarationsLoading ? "Loading…" : "Refresh declarations"}</button></div>
           {paymentDeclarations.filter(item => item.status === "pending").map(item => (
             <article className="payment-declaration-review" key={item.id}>
               <div><strong>{item.orderNumber} · {item.customerName || "Customer"}</strong><b>₦{Number(item.amount || 0).toLocaleString("en-NG")}</b></div>
               <p>Transfer date: {item.transferDate} · Reference: {item.reference}</p>
               {item.evidenceDriveUrl ? <p><a href={item.evidenceDriveUrl} target="_blank" rel="noreferrer">Open private payment evidence</a> · {item.evidenceFileName || "Receipt file"}</p> : null}
               <p>Payer: {item.payerName || "Not supplied"} · {item.note || ""}</p>
               <label>Review note<textarea value={declarationReviewNotes[item.id] || ""} onChange={e => setDeclarationReviewNotes(current => ({...current, [item.id]: e.target.value}))} placeholder="Optional note to customer"/></label>
               <div className="verification-actions"><button type="button" disabled={busy} onClick={() => reviewPaymentDeclaration(item, "verified")}>Verify and record payment</button><button type="button" disabled={busy} onClick={() => reviewPaymentDeclaration(item, "rejected")}>Reject declaration</button></div>
             </article>
           ))}
           {!paymentDeclarations.some(item => item.status === "pending") && <p className="staff-empty">No declarations are awaiting review.</p>}
          {paymentDeclarations.filter(item=>item.status!=="pending").map(item=><article className="payment-declaration-history" key={item.id}><strong>{item.orderNumber} · ₦{Number(item.amount||0).toLocaleString("en-NG")}</strong><span>{item.status}{item.reviewNote ? " · "+item.reviewNote : ""}</span></article>)}
        </section>}
        {payments.length ? <div className="payment-list">{payments.map(payment=><article className="payment-card" key={payment.id}><div><strong>{payment.orderNumber}</strong><span>{payment.customerName || "Customer"} · {payment.method}</span></div><b>₦{Number(payment.amount || 0).toLocaleString("en-NG")}</b><small>{payment.reference || "No reference"}{payment.createdAt?.toDate ? " · " + payment.createdAt.toDate().toLocaleDateString() : ""}</small></article>)}</div> : <p className="staff-empty">No payment transactions recorded yet.</p>}
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="payment-management customer-self-service">
        <div className="customer-management-heading"><div><h3>Declare a Bank Transfer</h3><p>Tell us about a transfer you have made so the team can verify it</p></div><button type="button" onClick={loadPaymentDeclarations} disabled={declarationsLoading}>{declarationsLoading ? "Loading…" : "Refresh declarations"}</button></div>
        <div className="customer-bank-instructions">
          <h4>Official bank transfer details</h4>
          {(paymentInstructions.accounts || (paymentInstructions.accountNumber ? [paymentInstructions] : [])).filter(account => account.bankName && account.accountName && account.accountNumber).map((account, index) => <div className="customer-bank-account" key={account.bankName + index}>
            <p><span>Bank</span><b>{account.bankName}</b></p>
            <p><span>Account name</span><b>{account.accountName}</b></p>
            <p><span>Account number</span><b>{account.accountNumber}</b></p>
          </div>)}
          {!(paymentInstructions.accounts || (paymentInstructions.accountNumber ? [paymentInstructions] : [])).some(account => account.bankName && account.accountName && account.accountNumber) && <p className="bank-extra-instructions">Company bank details are awaiting registered account-name verification. Please contact MR FOP FASHIONS through the website WhatsApp link before making a transfer.</p>}
          {paymentInstructions.instructions && <p className="bank-extra-instructions">{paymentInstructions.instructions}</p>}
          <small>Confirm these details before making a transfer. MR FOP FASHIONS will independently verify payments.</small>
        </div>
        <p className="payment-declaration-notice">Submitting this form does not confirm receipt of funds. Do not submit passwords, PINs, OTPs or full card details. Do not upload bank statements here.</p>
        {(() => {
          const verifiedAccounts = (paymentInstructions.accounts || (paymentInstructions.accountNumber ? [paymentInstructions] : [])).filter(account => account.bankName && account.accountName && account.accountNumber);
          const selectedAccount = verifiedAccounts[Number(selectedPaymentAccount)] || verifiedAccounts[0];
          return verifiedAccounts.length ? <div className="payment-account-choice">
            <label>Choose the company bank account<select value={String(Math.min(Number(selectedPaymentAccount) || 0, verifiedAccounts.length - 1))} onChange={event => setSelectedPaymentAccount(event.target.value)}>{verifiedAccounts.map((account,index)=><option key={account.bankName+index} value={index}>{account.bankName} · {account.accountNumber}</option>)}</select></label>
            {selectedAccount && <div className="payment-account-copy"><span><small>Account name</small><strong>{selectedAccount.accountName}</strong></span><span><small>Account number</small><strong>{selectedAccount.accountNumber}</strong></span><button type="button" onClick={() => copyPaymentAccountNumber(selectedAccount.accountNumber)}>Copy account number</button></div>}
          </div> : null;
        })()}
        <form className="portal-form" onSubmit={submitPaymentDeclaration}>
          <label>Order<select required value={declarationForm.orderId} onChange={e=>setDeclarationForm({...declarationForm,orderId:e.target.value})}><option value="">Select your order</option>{myOrders.map(order=><option key={order.id} value={order.id}>{order.orderNumber || order.id} — {order.item}</option>)}</select></label>
          <label>Amount transferred (₦)<input required type="number" min="0.01" step="0.01" value={declarationForm.amount} onChange={e=>setDeclarationForm({...declarationForm,amount:e.target.value})} placeholder="0.00"/></label>
          <label>Transfer date<input required type="date" value={declarationForm.transferDate} onChange={e=>setDeclarationForm({...declarationForm,transferDate:e.target.value})}/></label>
          <label>Bank transaction reference / narration<input required maxLength="120" value={declarationForm.reference} onChange={e=>setDeclarationForm({...declarationForm,reference:e.target.value})} placeholder="Reference shown by your bank"/></label>
          <label>Name on the sending account<input maxLength="100" value={declarationForm.payerName} onChange={e=>setDeclarationForm({...declarationForm,payerName:e.target.value})} placeholder="Account holder name"/></label>
          <label>Additional note (optional)<textarea maxLength="500" value={declarationForm.note} onChange={e=>setDeclarationForm({...declarationForm,note:e.target.value})} placeholder="Any useful transfer detail"/></label>
          <label>Payment evidence (JPG, PNG, WebP or PDF; max 15 MB)<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setPaymentEvidenceFile(e.target.files?.[0] || null)}/></label>
          <p className="portal-hint">The file is uploaded privately to Google Drive and shared with the company account for verification. Do not upload a full bank statement.</p>
          <button type="button" className="portal-submit" disabled={busy || !myOrders.length} onClick={event => { const form = event.currentTarget.form; if (form && form.reportValidity()) submitPaymentDeclaration({ preventDefault: () => {}, currentTarget: form }); }}>{busy ? "Submitting…" : "Submit transfer declaration"}</button>
        </form>
        {paymentDeclarations.length ? <div className="payment-declaration-list">{paymentDeclarations.map(item=><article key={item.id}><div><strong>{item.orderNumber}</strong><span>₦{Number(item.amount||0).toLocaleString("en-NG")} · {item.transferDate}</span></div><b className={"declaration-status "+item.status}>{item.status === "verified" ? "Verified" : item.status === "rejected" ? "Rejected" : "Pending review"}</b><small>Reference: {item.reference}{item.reviewNote ? " · Review note: "+item.reviewNote : ""}</small>{item.evidenceDriveUrl && <a href={item.evidenceDriveUrl} target="_blank" rel="noreferrer">View my uploaded evidence</a>}</article>)}</div> : <p className="staff-empty">No transfer declarations submitted yet.</p>}
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="payment-management"><div className="customer-management-heading"><div><h3>My Payment History</h3><p>Payments recorded against your orders</p></div><button type="button" onClick={loadPayments}>Refresh</button></div>{payments.length ? <div className="payment-list">{payments.map(payment=><article className="payment-card" key={payment.id}><div><strong>{payment.orderNumber}</strong><span>{payment.method}</span></div><b>₦{Number(payment.amount || 0).toLocaleString("en-NG")}</b><small>{payment.reference || "No reference"}{payment.createdAt?.toDate ? " · " + payment.createdAt.toDate().toLocaleDateString("en-NG") : ""}{payment.note ? " · " + payment.note : ""}</small></article>)}</div> : <p className="staff-empty">No payment transactions recorded yet.</p>}</section>}
      {canViewPOS && <section className="pos-management">
        <div className="customer-management-heading"><div><h3>Sales & Point of Sale</h3><p>Create sales, apply approved discounts, issue receipts, process returns and update stock automatically</p></div><button type="button" onClick={loadSales} disabled={salesLoading}>{salesLoading ? "Loading…" : "Refresh sales"}</button></div>
        {canOperatePOS && <form className="portal-form pos-form" onSubmit={completeSale}>
          <h4>New sale</h4>
          <label>Customer name (optional)<input value={saleForm.customerName} onChange={e=>setSaleForm({...saleForm,customerName:e.target.value})} placeholder="Leave blank for walk-in customer"/></label>
          <PosScanInput onScan={scanSaleCode}/>
          <div className="pos-add-row"><label>Product<select value={saleProductId} onChange={e=>setSaleProductId(e.target.value)}><option value="">Select product</option>{products.filter(product=>product.active !== false && Number(product.stock || 0) > 0).map(product=><option key={product.id} value={product.id}>{product.name} — {product.sku} · {Number(product.stock || 0)} available</option>)}</select></label><label>Qty<input type="number" min="1" step="1" value={saleQuantity} onChange={e=>setSaleQuantity(e.target.value)}/></label><button type="button" onClick={addSaleItem}>Add item</button></div>
          {saleCart.length ? <div className="pos-cart">{saleCart.map(item=><div className="pos-cart-row" key={item.productId}><div><strong>{item.name}</strong><span>{item.sku} · {item.quantity} × {sym}{item.price.toLocaleString("en-NG")}</span></div><b>{sym}{(item.quantity*item.price).toLocaleString("en-NG")}</b><button type="button" onClick={()=>setSaleCart(items=>items.filter(row=>row.productId!==item.productId))}>Remove</button></div>)}</div> : <p className="staff-empty">No products added to this sale yet.</p>}
          {maxPosDiscountPercent > 0 && <label>Discount % (role limit: up to {maxPosDiscountPercent}%)<input type="number" min="0" max={maxPosDiscountPercent} step="1" value={saleForm.discountPercent} onChange={e=>setSaleForm({...saleForm,discountPercent:e.target.value})}/></label>}
          <div className="pos-total"><span>Subtotal: {sym}{posCartSubtotal.toLocaleString("en-NG")}{posDiscountAmount > 0 ? ` · Discount: −${sym}${posDiscountAmount.toLocaleString("en-NG")}` : ""}{posTaxAmount > 0 ? ` · ${posTaxLabel} (${posTaxRatePercent}%): ${sym}${posTaxAmount.toLocaleString("en-NG")}` : ""}</span><strong>{sym}{posGrandTotal.toLocaleString("en-NG")}</strong></div>
          <label>Payment method<select value={saleForm.paymentMethod} onChange={e=>setSaleForm({...saleForm,paymentMethod:e.target.value})}>{(businessConfig.paymentMethods || ["Cash", "Bank transfer", "POS", "Card", "Other"]).map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Amount received ({sym})<input type="number" min="0" step="0.01" value={saleForm.amountPaid} onChange={e=>setSaleForm({...saleForm,amountPaid:e.target.value})} placeholder="Enter amount paid"/></label>
          <button className="portal-submit" disabled={busy || !saleCart.length}>{busy ? "Processing sale…" : "Complete sale & generate receipt"}</button>
        </form>}
        <div className="pos-report-grid">
          <article><span>Today's sales</span><strong>{sym}{sales.filter(sale=>sale.createdAt?.toDate && sale.createdAt.toDate().toDateString()===new Date().toDateString()).reduce((sum,sale)=>sum+Number(sale.total||0),0).toLocaleString("en-NG")}</strong></article>
          <article><span>This week's sales</span><strong>{sym}{sales.filter(sale=>sale.createdAt?.toDate && (Date.now()-sale.createdAt.toDate().getTime())<=7*86400000).reduce((sum,sale)=>sum+Number(sale.total||0),0).toLocaleString("en-NG")}</strong></article>
          <article><span>This month's sales</span><strong>{sym}{sales.filter(sale=>sale.createdAt?.toDate && sale.createdAt.toDate().getMonth()===new Date().getMonth() && sale.createdAt.toDate().getFullYear()===new Date().getFullYear()).reduce((sum,sale)=>sum+Number(sale.total||0),0).toLocaleString("en-NG")}</strong></article>
          <article><span>POS Returns recorded</span><strong>{sym}{posReturns.reduce((sum,r)=>sum+Number(r.refundAmount||0),0).toLocaleString("en-NG")}</strong></article>
        </div>
        {canOperatePOS && <form className="portal-form pos-return-box" onSubmit={submitPosReturn} data-testid="pos-return-form">
          <h4>Record POS Return / Refund</h4>
          <label>Original receipt<select required value={posReturnForm.saleId} onChange={e=>{const nextSale=sales.find(s=>s.id===e.target.value);setPosReturnForm(f=>({...f,saleId:e.target.value,productId:nextSale?.items?.[0]?.productId||"",quantity:"1"}));}}><option value="">Select receipt</option>{sales.slice(0,80).map(s=><option key={s.id} value={s.id}>{s.receiptNumber || s.id} · {s.customerName} · {sym}{Number(s.total||0).toLocaleString("en-NG")}</option>)}</select></label>
          {posReturnForm.saleId && <label>Returned item<select required value={posReturnForm.productId} onChange={e=>setPosReturnForm(f=>({...f,productId:e.target.value}))}>{(sales.find(s=>s.id===posReturnForm.saleId)?.items || []).map(it=><option key={it.productId} value={it.productId}>{it.name} (sold: {it.quantity} × {sym}{Number(it.unitPrice||0).toLocaleString("en-NG")})</option>)}</select></label>}
          <label>Return quantity<input type="number" min="1" step="1" required value={posReturnForm.quantity} onChange={e=>setPosReturnForm(f=>({...f,quantity:e.target.value}))}/></label>
          <label>Refund method<select value={posReturnForm.refundMethod} onChange={e=>setPosReturnForm(f=>({...f,refundMethod:e.target.value}))}>{(businessConfig.paymentMethods || ["Cash", "Bank transfer", "POS", "Card", "Other"]).map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Reason for return<input required maxLength={300} value={posReturnForm.reason} onChange={e=>setPosReturnForm(f=>({...f,reason:e.target.value}))} placeholder="Size exchange, defect, customer return"/></label>
          <button className="portal-submit secondary" disabled={busy || !posReturnForm.saleId}>{busy ? "Recording return…" : "Process return & restore stock"}</button>
        </form>}
        {posReturns.length > 0 && <div className="pos-history"><h4>Recent POS returns ({posReturns.length})</h4>{posReturns.slice(0, 10).map(r=><article className="pos-sale-card" key={r.id}><div><strong>{r.receiptNumber} · {r.productName}</strong><span>Qty {r.quantity} · {r.refundMethod} · {r.reason}</span></div><b>−{sym}{Number(r.refundAmount||0).toLocaleString("en-NG")}</b></article>)}</div>}
        <h4 className="pos-history-title">Sales history</h4>
        {salesLoading ? <p className="staff-empty">Loading sales…</p> : sales.length ? <div className="pos-history">{sales.map(sale=><article className="pos-sale-card" key={sale.id}><div><strong>{sale.receiptNumber}</strong><span>{sale.customerName} · {sale.paymentMethod}</span></div><b>{sym}{Number(sale.total||0).toLocaleString("en-NG")}</b><small>{sale.items?.map(item=>item.name+" × "+item.quantity).join(", ")} · {sale.paymentStatus}{Number(sale.discountAmount||0)>0 ? ` · Discount ${sym}${Number(sale.discountAmount).toLocaleString("en-NG")}` : ""} · Profit {sym}{Number(sale.grossProfit||0).toLocaleString("en-NG")}</small><button type="button" className="receipt-open-button" onClick={()=>setSelectedReceipt(sale)}>View / print receipt</button></article>)}</div> : <p className="staff-empty">No sales recorded yet.</p>}
        {selectedReceipt && <div ref={receiptDialogRef} className="receipt-overlay" role="dialog" aria-modal="true" aria-label="Sales receipt" tabIndex="-1"><div className="receipt-panel"><div className="receipt-actions"><button type="button" onClick={()=>printPosReceiptDocument(selectedReceipt,{currencySymbol:sym,taxLabel:posTaxLabel,companyProfile:companyProfileDraft})}>Print / Save as PDF</button><button type="button" onClick={()=>setSelectedReceipt(null)}>Close</button></div><div className="receipt-print"><header className="receipt-header"><div className="receipt-monogram">MF</div><div><h2>MR FOP FASHIONS</h2><p>COMPANY NIGERIA LIMITED</p><small>Crafted with purpose since 2010 · Ijebu Ode, Ogun State, Nigeria</small></div></header><div className="receipt-title"><h3>SALES RECEIPT</h3><strong>{selectedReceipt.receiptNumber || "Receipt"}</strong></div><div className="receipt-meta"><p><span>Date</span><b>{selectedReceipt.createdAt?.toDate ? selectedReceipt.createdAt.toDate().toLocaleString("en-NG") : "Date not available"}</b></p><p><span>Customer</span><b>{selectedReceipt.customerName || "Walk-in customer"}</b></p><p><span>Payment method</span><b>{selectedReceipt.paymentMethod || "Not recorded"}</b></p></div><table className="receipt-items"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{(selectedReceipt.items || []).map((item,index)=><tr key={item.productId || index}><td>{item.name}{item.sku ? <small>SKU: {item.sku}</small> : null}</td><td>{item.quantity}</td><td>{sym}{Number(item.unitPrice || 0).toLocaleString("en-NG")}</td><td>{sym}{Number(item.lineTotal ?? item.quantity*item.unitPrice ?? 0).toLocaleString("en-NG")}</td></tr>)}</tbody></table><div className="receipt-totals"><p><span>Subtotal</span><b>{sym}{Number(selectedReceipt.subtotal ?? selectedReceipt.total ?? 0).toLocaleString("en-NG")}</b></p>{Number(selectedReceipt.discountAmount||0)>0 && <p><span>Discount</span><b>− {sym}{Number(selectedReceipt.discountAmount).toLocaleString("en-NG")}</b></p>}{Number(selectedReceipt.taxAmount||0)>0 && <p><span>{selectedReceipt.taxLabel || posTaxLabel}</span><b>{sym}{Number(selectedReceipt.taxAmount).toLocaleString("en-NG")}</b></p>}<p><span>Total</span><b>{sym}{Number(selectedReceipt.total || 0).toLocaleString("en-NG")}</b></p><p><span>Amount paid</span><b>{sym}{Number(selectedReceipt.amountPaid || 0).toLocaleString("en-NG")}</b></p><p><span>Balance</span><b>{sym}{Number(selectedReceipt.balance || 0).toLocaleString("en-NG")}</b></p><p className="receipt-payment-status"><span>Payment status</span><b>{String(selectedReceipt.paymentStatus || "unpaid").replace("_"," ").toUpperCase()}</b></p></div><footer className="receipt-footer"><strong>Thank you for choosing MR FOP FASHIONS.</strong><span>We appreciate your patronage.</span><small>For enquiries: +234 805 547 2913</small></footer></div></div></div>}
      </section>}
      {(claims.superAdmin || claims.staffRole === "finance") && <section className="finance-management">
        <div className="customer-management-heading"><div><h3>Financial Management</h3><p>Business performance, cash flow and expense reporting</p></div><button type="button" onClick={()=>Promise.all([loadSales(),loadExpenses()])}>Refresh financial data</button></div>
        <div className="finance-toolbar"><label>Period<select value={financePeriod} onChange={e=>setFinancePeriod(e.target.value)}><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">This week</option><option value="month">This month</option><option value="lastMonth">Last month</option><option value="year">This year</option><option value="all">All time</option><option value="custom">Custom</option></select></label>{financePeriod==="custom"&&<><label>From<input type="date" value={financeStart} onChange={e=>setFinanceStart(e.target.value)}/></label><label>To<input type="date" value={financeEnd} onChange={e=>setFinanceEnd(e.target.value)}/></label></>}<button type="button" onClick={exportFinanceCSV}>Export CSV for Excel</button><button type="button" onClick={printFinanceReport}>Print / Save PDF</button></div>
        <div className="finance-report-grid"><article><span>Sales revenue</span><strong>{sym}{financeRevenue.toLocaleString("en-NG")}</strong></article><article><span>Cash received</span><strong>{sym}{financeReceived.toLocaleString("en-NG")}</strong></article><article><span>Cost of goods sold</span><strong>{sym}{financeCOGS.toLocaleString("en-NG")}</strong></article><article><span>Gross profit</span><strong>{sym}{financeGross.toLocaleString("en-NG")}</strong></article><article><span>Operating expenses</span><strong>{sym}{financeExpenseTotal.toLocaleString("en-NG")}</strong></article><article className="finance-net"><span>Estimated net profit</span><strong>{sym}{financeNet.toLocaleString("en-NG")}</strong></article></div>
        <p className="finance-note">POS sales, POS returns ({sym}{posReturns.reduce((s,r)=>s+Number(r.refundAmount||0),0).toLocaleString("en-NG")}), and recorded expenses within the selected period. Customer-order payments are excluded to prevent double-counting.</p>
        <div className="finance-chart"><h4>Daily revenue and expenses · last 7 days</h4><div className="finance-trend-chart">{financeTrend.map(day=>{const max=Math.max(1,...financeTrend.map(x=>Math.max(x.revenue,x.expense)));return <div className="finance-trend-day" key={day.label}><div className="finance-trend-bars"><i title={"Revenue "+sym+day.revenue} style={{height:Math.max(2,day.revenue/max*100)+"%"}}/><i className="expense-bar" title={"Expenses "+sym+day.expense} style={{height:Math.max(2,day.expense/max*100)+"%"}}/></div><small>{day.label}</small></div>})}</div><div className="finance-trend-legend"><span>Revenue</span><span>Expenses</span></div></div>
        <div className="finance-analytics-grid"><div className="finance-chart"><h4>Payment method breakdown</h4>{financeMethods.map(x=><div className="finance-method-row" key={x.method}><span>{x.method}</span><span>Sales {sym}{x.sales.toLocaleString("en-NG")}</span><span>Expenses {sym}{x.expenses.toLocaleString("en-NG")}</span></div>)}</div><div className="finance-chart"><h4>Expense categories</h4>{financeCategories.length?financeCategories.map(x=><div className="finance-category-row" key={x.category}><span>{x.category}</span><b>{sym}{x.total.toLocaleString("en-NG")}</b><div><i style={{width:(financeExpenseTotal?x.total/financeExpenseTotal*100:0)+"%"}}/></div></div>):<p>No expenses in this period.</p>}</div></div>
        {(claims.superAdmin || claims.staffRole === "finance") && <form className="portal-form finance-expense-form" onSubmit={recordExpense}><h4>{expenseEditingId?"Edit business expense":"Record a business expense"}</h4><label>Description<input required value={expenseForm.title} onChange={e=>setExpenseForm({...expenseForm,title:e.target.value})}/></label><label>Category<select value={expenseForm.category} onChange={e=>setExpenseForm({...expenseForm,category:e.target.value})}>{businessConfig.expenseCategories.map(x=><option key={x}>{x}</option>)}</select></label><label>Amount ({sym})<input type="number" min="0.01" step="0.01" required value={expenseForm.amount} onChange={e=>setExpenseForm({...expenseForm,amount:e.target.value})}/></label><label>Date<input type="date" required value={expenseForm.expenseDate} onChange={e=>setExpenseForm({...expenseForm,expenseDate:e.target.value})}/></label><label>Payment method<select value={expenseForm.method} onChange={e=>setExpenseForm({...expenseForm,method:e.target.value})}>{(businessConfig.paymentMethods || ["Cash", "Bank transfer", "POS", "Card", "Other"]).map(m=><option key={m}>{m}</option>)}</select></label><label>Note<textarea value={expenseForm.note} onChange={e=>setExpenseForm({...expenseForm,note:e.target.value})}/></label><div className="finance-form-actions"><button className="portal-submit" disabled={busy}>{busy?"Saving…":expenseEditingId?"Save changes":"Record expense"}</button>{expenseEditingId&&<button type="button" onClick={()=>{setExpenseEditingId("");setExpenseForm({title:"",category:businessConfig.expenseCategories[0]||"Operations",amount:"",expenseDate:localDateString(),method:businessConfig.paymentMethods?.[0]||"Cash",note:""});}}>Cancel</button>}</div></form>}
        <div className="finance-expense-heading"><h4>Expense history</h4><button type="button" onClick={loadExpenses}>Refresh expenses</button></div><div className="finance-expense-filters"><input placeholder="Search expenses" aria-label="Search expenses" value={expenseSearch} onChange={e=>setExpenseSearch(e.target.value)}/><select aria-label="Filter expenses by category" value={expenseCategoryFilter} onChange={e=>setExpenseCategoryFilter(e.target.value)}><option>All</option>{[...new Set(expenses.map(x=>x.category||"Other"))].map(x=><option key={x}>{x}</option>)}</select></div>
        {expensesLoading?<p>Loading expenses…</p>:visibleExpenses.length?<div className="finance-expense-list">{visibleExpenses.map(item=><article className="finance-expense-card" key={item.id}><div><strong>{item.title}</strong><span>{item.category} · {item.expenseDate} · {item.method}</span>{item.note&&<small>{item.note}</small>}</div><b>{sym}{Number(item.amount||0).toLocaleString("en-NG")}</b>{claims.superAdmin && <div className="finance-record-actions"><button type="button" onClick={()=>editExpense(item)}>Edit</button><button type="button" onClick={()=>removeExpense(item)}>Delete</button></div>}</article>)}</div>:<p>No matching expenses.</p>}
      </section>}
      {claims.superAdmin && <SystemControlCentre user={user} claims={claims} />}
      {claims.superAdmin && <FabricCatalogue admin user={user} claims={claims} />}
      {claims.superAdmin && <AuditLogViewer />}
      {(claims.superAdmin || ["manager", "sales"].includes(claims.staffRole)) && <QRCodeKit />}
      {(claims.superAdmin || claims.staffRole === "manager") && <MaterialsInventory user={user} claims={claims} orders={orders} />}
      {canViewPOS && <PosShifts user={user} claims={claims} />}
      {claims.superAdmin && <BackupStatus />}
      {(claims.superAdmin || claims.staffRole === "manager") && <StaffRecords user={user} claims={claims} />}
      {(claims.superAdmin || ["manager", "finance"].includes(claims.staffRole)) && <BusinessReports user={user} />}
      {claims.superAdmin && <BusinessSettings user={user} claims={claims} />}
      {(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <ProductionDashboard orders={orders} />}
      {(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <ProductionTasks user={user} claims={claims} orders={orders} />}
      {(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <QualityControl user={user} claims={claims} orders={orders} />}
      {(claims.superAdmin || claims.staffRole === "manager") && <DeliveryRecords user={user} claims={claims} orders={orders} />}
      {(claims.superAdmin || claims.staffRole === "manager") && <FAQManager user={user} claims={claims} />}
      {(claims.superAdmin || claims.staffRole === "manager") && <WebsiteMediaManager user={user} />}
      {claims.superAdmin && <section className="inventory-management">
        <div className="customer-management-heading"><div><h3>Inventory & Product Management</h3><p>Add products, monitor stock and record stock movements</p></div><div><button type="button" onClick={loadProducts} disabled={productsLoading}>{productsLoading ? "Loading…" : "Refresh inventory"}</button> <button type="button" onClick={syncPublicCatalogue} disabled={busy || productsLoading} title="Rebuilds the public website catalogue from your published products">Sync public catalogue</button></div></div>
        <form ref={productFormRef} className="portal-form inventory-form" onSubmit={editingProductId ? saveProductEdit : createProduct}>
          <h4>{editingProductId ? "Edit product details" : "Add a product"}</h4>
          <label>Product name<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})} placeholder="e.g. Senator fabric set"/></label>
          <label>SKU / product code<input required value={productForm.sku} onChange={e=>setProductForm({...productForm,sku:e.target.value})} placeholder="e.g. MFO-001"/></label>
          <label>Category<select value={productForm.category} onChange={e=>setProductForm({...productForm,category:e.target.value})}>{businessConfig.productCategories.map(c=><option key={c}>{c}</option>)}{productForm.category && !businessConfig.productCategories.includes(productForm.category) && <option>{productForm.category}</option>}</select></label>
          <label>Description<textarea value={productForm.description} onChange={e=>setProductForm({...productForm,description:e.target.value})} placeholder="Product details, material, colour, sizes…"/></label>
          <label>Selling price (₦)<input type="number" min="0" step="0.01" required value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})} placeholder="0.00"/></label>
          <label>Product cost price (₦)<input type="number" min="0" step="0.01" required value={productForm.costPrice} onChange={e=>setProductForm({...productForm,costPrice:e.target.value})} placeholder="What the business paid to make or buy it"/></label>
          {!editingProductId && <label>Opening stock (whole units)<input type="number" min="0" step="1" required value={productForm.stock} onChange={e=>setProductForm({...productForm,stock:e.target.value})}/></label>}{editingProductId && <p className="staff-empty">Current stock: {products.find(item=>item.id===editingProductId)?.stock ?? 0}. Use Stock in / Stock out to change inventory quantities.</p>}
          <div className="portal-field">
            <label htmlFor="mrfop-product-image-picker">Upload product images from your device gallery</label>
            <input id="mrfop-product-image-picker" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setProductImageFiles(Array.from(e.target.files || []))}/>
            <p className="portal-hint">Select up to nine images in total (one main image and up to eight gallery views). JPG, PNG or WebP; maximum 10 MB per image. Images are uploaded to the company Google Drive.</p>
            {productImageFiles.length > 0 && <p className="portal-hint">{productImageFiles.length} image(s) selected: {productImageFiles.map(file=>file.name).join(", ")}</p>}
            <button type="button" className="portal-submit secondary" disabled={busy || productImagesUploading || !productImageFiles.length} onClick={uploadProductImages}>{productImagesUploading ? "Uploading images to Google Drive…" : "Upload selected images"}</button>
          </div>
          <label>Product image URL (optional)<input type="url" value={productForm.imageUrl} onChange={e=>setProductForm({...productForm,imageUrl:e.target.value})} placeholder="https://…"/></label>
          <label>Additional gallery image URLs (comma-separated, up to 8)<textarea rows="2" value={productForm.galleryImages} onChange={e=>setProductForm({...productForm,galleryImages:e.target.value})} placeholder="https://image-view-2…, https://image-view-3…"/></label>
          {(productForm.imageUrl || productForm.galleryImages) && <div className="customer-product-thumbnails" aria-label="Selected product image previews">{[productForm.imageUrl, ...productForm.galleryImages.split(",").map(value=>value.trim())].filter(Boolean).map((url,index)=><img key={url + index} src={url} alt={"Product image preview " + (index + 1)} loading="lazy"/>)}</div>}
          <label>Available colours (comma-separated)<input value={productForm.availableColors} onChange={e=>setProductForm({...productForm,availableColors:e.target.value})} placeholder="Navy, black, wine"/></label>
          <label>Available sizes (comma-separated)<input value={productForm.availableSizes} onChange={e=>setProductForm({...productForm,availableSizes:e.target.value})} placeholder="S, M, L, XL"/></label>
          <label>Barcode (optional, for POS scanning)<input value={productForm.barcode} maxLength={64} onChange={e=>setProductForm({...productForm,barcode:e.target.value})} placeholder="Scan or type the barcode"/></label>
          <label>Availability<select value={productForm.availability} onChange={e=>setProductForm({...productForm,availability:e.target.value})}>{AVAILABILITY.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="catalogue-check"><input type="checkbox" checked={!!productForm.published} onChange={e=>setProductForm({...productForm,published:e.target.checked})}/> Publish to the public website catalogue (customers see name, photos, price and options only — never cost or stock)</label>
          <label className="catalogue-check"><input type="checkbox" checked={!!productForm.featured} onChange={e=>setProductForm({...productForm,featured:e.target.checked})}/> Featured product</label>
          <label>Fabric options (comma-separated)<input value={productForm.fabricOptions} onChange={e=>setProductForm({...productForm,fabricOptions:e.target.value})} placeholder="Wool, cotton, linen"/></label>
          <label>Customisation options (comma-separated)<input value={productForm.customizationOptions} onChange={e=>setProductForm({...productForm,customizationOptions:e.target.value})} placeholder="Monogram, lapel style, sleeve finish"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : editingProductId ? "Save product changes" : "Add product"}</button>{editingProductId && <button type="button" className="portal-submit secondary" disabled={busy} onClick={()=>{setEditingProductId("");setProductForm({name:"",sku:"",category:"Custom clothing",description:"",price:"",costPrice:"",stock:"0",imageUrl:"",galleryImages:"",availableColors:"",fabricOptions:"",customizationOptions:""});setProductImageFiles([]);setError("");setMessage("Product editing cancelled.");}}>Cancel editing</button>}
        </form>
        {productsLoading ? <p className="staff-empty">Loading inventory…</p> : products.length ? <div className="inventory-list">{products.map(product=><article className="inventory-card" key={product.id}>
          {product.imageUrl && <img src={product.imageUrl} alt={product.name} loading="lazy"/>}
          <div className="inventory-product-info"><strong>{product.name}{product.published === true && product.active !== false && <span className="product-badge">PUBLIC</span>}{product.active === false && <span className="product-badge archived">ARCHIVED</span>}</strong><span>{product.sku} · {product.category}</span><p>{product.description || "No description added."}</p><b>{sym}{Number(product.price || 0).toLocaleString("en-NG")}</b><span className={Number(product.stock || 0) <= Number(businessConfig.businessRules?.lowStockThreshold ?? 5) ? "stock-low" : "stock-ok"}>Stock available: {Number(product.stock || 0)}</span></div>
          <div className="stock-adjust"><button type="button" disabled={busy} onClick={()=>startProductEdit(product)}>Edit product</button><button type="button" disabled={busy} onClick={()=>setProductArchived(product, product.active !== false)}>{product.active === false ? "Restore product" : "Archive product"}</button><input type="number" min="1" step="1" value={stockAdjustments[product.id] || ""} onChange={e=>setStockAdjustments(current=>({...current,[product.id]:e.target.value}))} placeholder="Quantity" aria-label={"Stock quantity to adjust for " + product.name}/><button type="button" disabled={busy} onClick={()=>adjustStock(product,"in")}>Stock in</button><button type="button" disabled={busy} onClick={()=>adjustStock(product,"out")}>Stock out</button></div>
        </article>)}</div> : <p className="staff-empty">No products added yet. Use the form above to create your first product.</p>}
      </section>}
      {!claims.superAdmin && !claims.staffRole && <section className="inventory-management">
        <div className="customer-management-heading"><div><h3>Product Catalogue</h3><p>Browse products and current availability</p></div><div><button type="button" onClick={loadProducts} disabled={productsLoading}>{productsLoading ? "Loading…" : "Refresh catalogue"}</button>{portalBasket.length > 0 && <button type="button" onClick={transferPortalBasketToOrder}>Order basket ({cartSummary(portalBasket).totalCount})</button>}</div></div>
        {!productsLoading && products.some(product=>product.active !== false) && <CatalogueControls products={products} filters={catalogueFilters} onChange={setCatalogueFilters} resultCount={catalogueVisible.length}/>}
        {productsLoading ? <p className="staff-empty">Loading products…</p> : products.filter(product=>product.active !== false).length === 0 ? <p className="staff-empty">Our product catalogue is being updated. Please check again soon.</p> : catalogueVisible.length ? <div className="inventory-list">{catalogueVisible.map(product=><article className="inventory-card customer-product-card" key={product.id}>
          {(() => { const images = [...new Set([product.imageUrl, ...(product.galleryImages || [])].filter(Boolean))].slice(0, 9); const selectedImage = productGallerySelection[product.id] || images[0]; return <div className="customer-product-gallery">{selectedImage && <img className="customer-product-main-image" src={selectedImage} alt={product.name + " design view"} loading="lazy"/>}{images.length > 1 && <div className="customer-product-thumbnails" aria-label={product.name + " image views"}>{images.map((url,index)=><button type="button" key={url} className={selectedImage === url ? "active" : ""} onClick={()=>setProductGallerySelection(current=>({...current,[product.id]:url}))} aria-label={"Show image view " + (index+1)} aria-pressed={selectedImage === url}><img src={url} alt="" loading="lazy"/></button>)}</div>}</div>; })()}
          <div className="inventory-product-info"><strong>{product.name}{product.featured && <span className="product-badge">FEATURED</span>}</strong><span>{product.category}</span><p>{product.description || "Contact us for more details."}</p>{product.availableSizes?.length > 0 && <p><strong>Sizes:</strong> {product.availableSizes.join(", ")}</p>}{product.availableColors?.length > 0 && <p><strong>Colours:</strong> {product.availableColors.join(", ")}</p>}{product.fabricOptions?.length > 0 && <p><strong>Fabric options:</strong> {product.fabricOptions.join(", ")}</p>}{product.customizationOptions?.length > 0 && <p><strong>Customisation:</strong> {product.customizationOptions.join(", ")}</p>}<b>{sym}{Number(product.price || 0).toLocaleString("en-NG")}</b><span className={Number(product.stock || 0) > 0 ? "stock-ok" : "stock-low"}>{Number(product.stock || 0) > 0 ? "In stock" : "Currently out of stock"}</span><button type="button" className="portal-submit secondary" onClick={()=>setSelectedProductDetail(product)}>View full details</button><button type="button" className="portal-submit secondary" onClick={()=>handlePortalAddToBasket(product,{size:product.availableSizes?.[0]||"",colour:product.availableColors?.[0]||"",quantity:1})}>Add to basket</button><button type="button" className="portal-submit secondary" onClick={()=>toggleProductFavourite(product)} aria-pressed={favouriteProductIds.includes(product.id)}>{favouriteProductIds.includes(product.id) ? "♥ Saved to favourites" : "♡ Save design"}</button><button type="button" className="portal-submit" onClick={()=>requestCatalogueDesign(product)}>Request this design</button></div>
        </article>)}</div> : <p className="staff-empty" role="status">No designs match your filters. Try clearing some filters.</p>}
      </section>}
      <ProductDetailModal product={selectedProductDetail} related={relatedProducts(selectedProductDetail, products)} onSelectRelated={setSelectedProductDetail} onClose={()=>setSelectedProductDetail(null)} onRequest={requestCatalogueDesign} onAddToCart={handlePortalAddToBasket} currencySymbol={sym} favourite={!!selectedProductDetail && favouriteProductIds.includes(selectedProductDetail.id)} onToggleFavourite={toggleProductFavourite}/>
      {(claims.superAdmin || claims.staffRole === "manager") && <section className="customer-management"><div className="customer-management-heading"><div><h3>Customer review moderation</h3><p>Only reviews linked to delivered orders can be submitted; publication requires approval.</p></div><button type="button" onClick={loadReviewModeration}>Refresh reviews</button></div>{moderationReviews.length ? <div className="appointment-list">{moderationReviews.map(review=><article className="appointment-card" key={review.id}><strong>{review.customerName || "Customer"} · {review.rating}/5</strong><p>Order: {review.orderId}</p><p>{review.comment}</p><div className="row-actions"><button type="button" disabled={busy} onClick={()=>moderateReview(review,"approved")}>Approve for publication</button><button type="button" disabled={busy} onClick={()=>moderateReview(review,"rejected")}>Reject</button></div></article>)}</div> : <p className="staff-empty">No pending reviews are loaded. Use Refresh reviews to check the queue.</p>}</section>}
      {canManageCRM && <section className="customer-management">
        <div className="customer-management-heading"><div><h3>Customer Management</h3><p>View and update registered customer profiles</p></div><button type="button" onClick={loadCustomers} disabled={customerLoading}>{customerLoading ? "Loading…" : "Refresh customers"}</button></div>
        <input className="customer-search" type="search" aria-label="Search customers by name, email or phone" value={customerSearch} onChange={e=>setCustomerSearch(e.target.value)} placeholder="Search by name, email or phone"/>
        {customerLoading ? <p className="staff-empty">Loading customer accounts…</p> : <div className="customer-list">
          {filteredCustomers.map(customer=><article className="customer-row" key={customer.uid}><div><strong>{customer.displayName || "Name not provided"}</strong><span>{customer.email}</span><small>{customer.phone || "No phone number"}</small></div><button type="button" onClick={()=>openCustomer(customer)}>View profile</button></article>)}
          {customers.length === 0 ? <p className="staff-empty">No customer accounts found yet.</p> : filteredCustomers.length === 0 ? <p className="staff-empty" role="status">No customers match “{customerSearch.trim()}”. Try a different name, email or phone number.</p> : null}
        </div>}
      </section>}
      {canManageCRM && selectedCustomer && <section className="customer-detail">
        <div className="customer-detail-heading"><h3>Customer profile</h3><button type="button" onClick={()=>setSelectedCustomer(null)}>Close</button></div>
        <form className="portal-form" onSubmit={saveCustomer}>
          <label>Full name<input value={customerForm.displayName} onChange={e=>setCustomerForm({...customerForm,displayName:e.target.value})} required/></label>
          <label>Email address<input value={selectedCustomer.email || ""} disabled/></label>
          <label>Phone number<input value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})} placeholder="Customer phone"/></label>
          <label>Address<textarea value={customerForm.address} onChange={e=>setCustomerForm({...customerForm,address:e.target.value})} placeholder="Customer address"/></label>
          <button className="portal-submit" disabled={busy}>{busy ? "Saving…" : "Save customer changes"}</button>
        </form>
        <h4>Order history</h4>
        {customerOrders.length ? customerOrders.map(order=><article className="customer-order" key={order.id}><strong>{order.orderNumber || order.id}</strong><span>{order.status || "Status not set"}</span><small>{order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString() : "Date not recorded"}</small></article>) : <p className="staff-empty">No orders found for this customer yet.</p>}
      </section>}
      {canManageCRM && <CustomerCRM user={user} claims={claims} customers={customers} orders={orders} currencySymbol={sym} clothingCategories={businessConfig.clothingCategories || []} />}
      {canManageCRM && <section className="customer-management" data-testid="contact-enquiries-inbox">
        <div className="customer-management-heading"><div><h3>Visitor Contact &amp; Business Enquiries</h3><p>Website general messages and corporate/bulk enquiries submitted by visitors</p></div><div><select value={enquiryStatusFilter} onChange={e=>setEnquiryStatusFilter(e.target.value)} aria-label="Filter enquiries by status"><option value="ALL">All statuses</option><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select> <button type="button" onClick={loadContactEnquiries} disabled={enquiriesLoading}>{enquiriesLoading ? "Loading…" : "Refresh enquiries"}</button></div></div>
        {enquiriesLoading ? <p className="staff-empty">Loading enquiries…</p> : contactEnquiries.filter(i=>enquiryStatusFilter==="ALL" || (i.status||"new")===enquiryStatusFilter).length ? <div className="appointment-list">{contactEnquiries.filter(i=>enquiryStatusFilter==="ALL" || (i.status||"new")===enquiryStatusFilter).map(item=>{const waDigits=String(item.phone||"").replace(/\D/g,"").replace(/^0/,"234");return <article className="appointment-card" key={item.id}><div><strong>{item.reference || item.id} · {item.subject}</strong><span>{item.enquiryType === "business" ? "Business / Bulk Enquiry" : "General Contact"} · {item.name} ({item.email}){item.phone ? " · " + item.phone : ""}{item.organisation ? " · " + item.organisation : ""}</span></div><p>{item.message}</p><div className="row-actions"><label>Status<select value={item.status||"new"} disabled={busy} onChange={e=>updateContactEnquiryStatus(item,e.target.value)}><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label>{waDigits && <a className="portal-submit secondary" href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${item.name}, thank you for your enquiry (${item.reference || ""}) at MR FOP FASHIONS.`)}`} target="_blank" rel="noreferrer">Reply on WhatsApp</a>}</div></article>;})}</div> : <p className="staff-empty">No visitor enquiries found for this filter.</p>}
      </section>}
      {(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <section className="customer-management">
        <div className="customer-management-heading"><div><h3>Designer-entered measurements</h3><p>Record an in-studio fitting for a customer with an existing measurement profile. Values are stored in centimetres.</p></div></div>
        <form className="portal-form inventory-form" onSubmit={saveDesignerMeasurement}>
          <label>Customer<select required value={designerMeasurementForm.customerUid} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,customerUid:e.target.value})}><option value="">Select a measurement customer</option>{[...new Map([...customers.map(item=>({customerUid:item.uid,customerName:item.displayName || item.email || "Customer"})),...allMeasurements.map(item=>({customerUid:item.customerUid,customerName:item.customerName || "Customer"}))].map(item=>[item.customerUid,item])).values()].map(item=><option key={item.customerUid} value={item.customerUid}>{item.customerName} · {item.customerUid.slice(0,8)}</option>)}</select></label>
          <label>Profile name<input maxLength={60} value={designerMeasurementForm.profileName} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,profileName:e.target.value})} placeholder="e.g. In-studio suit fitting"/></label>
          <label>Garment profile<select value={designerMeasurementForm.garmentType} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,garmentType:e.target.value})}>{Object.keys(MEASUREMENT_PROFILES).map(type=><option key={type}>{type}</option>)}</select></label>
          <label>Input unit<select value={designerMeasurementForm.unit} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,unit:e.target.value})}><option value="cm">Centimetres (cm)</option><option value="in">Inches (in)</option></select></label>
          <div className="measurement-grid">{(MEASUREMENT_PROFILES[designerMeasurementForm.garmentType] || MEASUREMENT_PROFILES["General body profile"]).map(([key,label])=><label key={key}>{label} ({designerMeasurementForm.unit})<input type="number" min="0.1" step="0.1" value={designerMeasurementForm[key] || ""} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,[key]:e.target.value})} placeholder={designerMeasurementForm.unit}/></label>)}</div>
          {(businessConfig.customMeasurementFields || []).length > 0 && <div className="measurement-grid">{businessConfig.customMeasurementFields.map(field=><label key={field}>{field} ({designerMeasurementForm.unit} / fit)<input maxLength={60} value={designerMeasurementForm.customFields?.[field] || ""} onChange={e=>setDesignerMeasurementForm(current=>({...current,customFields:{...(current.customFields||{}),[field]:e.target.value}}))} placeholder={`Enter ${field.toLowerCase()}`}/></label>)}</div>}
          <MeasurementGuide garmentType={designerMeasurementForm.garmentType}/>
          <label>Fitting notes<textarea maxLength={1000} value={designerMeasurementForm.notes} onChange={e=>setDesignerMeasurementForm({...designerMeasurementForm,notes:e.target.value})} placeholder="Record fitting observations or customer-approved adjustments"/></label>
          <p className="portal-hint">The customer receives an in-app notification. This entry is marked as pending review; it does not authorize cutting or production until the measurements are confirmed.</p>
          <button className="portal-submit" disabled={busy || !(customers.some(item=>item.uid===designerMeasurementForm.customerUid) || allMeasurements.some(item=>item.customerUid===designerMeasurementForm.customerUid))}>{busy ? "Saving measurements…" : "Save designer-entered measurements"}</button>
        </form>
      </section>}
      {(claims.superAdmin || ["manager", "tailor"].includes(claims.staffRole)) && <section className="customer-management">
        <div className="customer-management-heading"><div><h3>Customer Measurements</h3><p>Private fitting records submitted by customers</p></div><button type="button" onClick={loadAdminCustomerServices}>Refresh records</button></div>
        {allMeasurements.length ? <div className="measurement-list">{allMeasurements.map(item=><article className="appointment-card" key={item.id}><strong>{item.customerName || "Customer"} · {item.customerUid}</strong><span>{item.entrySource === "designer" ? "Entered by designer" : "Customer-submitted"} · {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString("en-NG") : "Date not available"}</span><div className="measurement-values">{ALL_MEASUREMENT_FIELDS.map(key=>[key.replace(/[A-Z]/g," $&").replace(/^./,c=>c.toUpperCase()),item[key]]).filter(([,value])=>value!==null&&value!==undefined&&value!=="").map(([label,value])=><span key={label}>{label}: {value} cm</span>)}{Object.entries(item.customFields || {}).filter(([,v])=>v!==null&&v!==undefined&&String(v).trim()!=="").map(([k,v])=><span key={k}>{k}: {v}</span>)}</div>{item.notes&&<p>{item.notes}</p>}<p><strong>Designer review:</strong> {item.verificationStatus || "Awaiting review"}</p>{item.verificationNote&&<p>{item.verificationNote}</p>}<label>Review status<select value={item.verificationStatus || "pending"} disabled={busy} onChange={e=>reviewMeasurement(item.id,e.target.value,item.verificationNote || "")}><option value="pending">Awaiting review</option><option value="verified">Verified by designer</option><option value="revision-needed">Revision needed</option></select></label><label>Designer notes<textarea defaultValue={item.verificationNote || ""} maxLength={1000} id={"measurement-note-"+item.id}/></label><button type="button" disabled={busy} onClick={()=>reviewMeasurement(item.id,item.verificationStatus || "pending",document.getElementById("measurement-note-"+item.id)?.value || "")}>Save review</button><MeasurementHistory measurement={item} fieldKeys={ALL_MEASUREMENT_FIELDS} user={user} claims={claims} customerName={item.customerName || ""} canCorrect={!!(claims.superAdmin || ["manager","tailor"].includes(claims.staffRole))} onChanged={loadAdminCustomerServices}/></article>)}</div> : <p className="staff-empty">No customer measurements have been submitted.</p>}
      </section>}
      {claims.superAdmin && <section className="customer-management">
        <div className="customer-management-heading"><div><h3>Fashion Institute Enquiries</h3><p>Review course and training enquiries from customers</p></div><button type="button" onClick={loadAdminCustomerServices}>Refresh enquiries</button></div>
        {allTrainingEnquiries.length ? <div className="appointment-list">{allTrainingEnquiries.map(item=><article className="appointment-card" key={item.id}><div><strong>{item.customerName || "Customer"}</strong><span>{item.customerEmail || item.customerUid}</span></div><p>{item.course} · {item.mode}</p>{item.message&&<p>{item.message}</p>}<label className="appointment-status">Enquiry status<select value={item.status || "pending"} disabled={busy} onChange={e=>updateTrainingStatus(item.id,e.target.value)}><option value="pending">Pending</option><option value="contacted">Contacted</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="completed">Completed</option></select></label></article>)}</div> : <p className="staff-empty">No training enquiries have been received.</p>}
      </section>}
      {claims.superAdmin && <section className="staff-management"><div className="staff-management-heading"><h3><Users/> Staff directory</h3><button type="button" onClick={loadStaff} disabled={staffLoading}>{staffLoading ? "Loading…" : "Refresh list"}</button></div>{staffMembers.length ? <div className="staff-list">{staffMembers.map(member=><article className="staff-member" key={member.uid}><div><strong>{member.email || "Staff account"}</strong><span>{businessConfig.staffRoleMeta?.[member.role === "tailor" ? "designer" : member.role]?.label || member.role}</span></div><button type="button" onClick={()=>removeStaff(member.uid)} disabled={busy}>Remove access</button>{member.role === "tailor" && <div className="designer-availability-editor"><strong>Working availability</strong><div className="designer-weekdays">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day,index)=><label key={day}><input type="checkbox" checked={designerAvailabilityDraft(member).days.includes(index)} disabled={busy} onChange={e=>setDesignerAvailabilityEdits(current=>({...current,[member.uid]:{...designerAvailabilityDraft(member),days:e.target.checked?[...designerAvailabilityDraft(member).days,index]:designerAvailabilityDraft(member).days.filter(value=>value!==index)}}))}/>{day}</label>)}</div><div className="designer-hours"><label>Start time<input type="time" value={designerAvailabilityDraft(member).start} disabled={busy} onChange={e=>setDesignerAvailabilityEdits(current=>({...current,[member.uid]:{...designerAvailabilityDraft(member),start:e.target.value}}))}/></label><label>End time<input type="time" value={designerAvailabilityDraft(member).end} disabled={busy} onChange={e=>setDesignerAvailabilityEdits(current=>({...current,[member.uid]:{...designerAvailabilityDraft(member),end:e.target.value}}))}/></label></div><small>{member.availabilityUpdatedAt ? "Schedule saved" : "No working schedule saved yet"}</small><button type="button" disabled={busy} onClick={()=>saveDesignerAvailability(member)}>Save working hours</button></div>}</article>)}</div> : <p className="staff-empty">No staff permissions are listed yet. Add your first staff member below.</p>}</section>}
      {claims.superAdmin && <form className="portal-form staff-form" onSubmit={addStaff}><h3><Users/> Manage staff access</h3><label>Staff email<input type="email" required value={staffEmail} onChange={e=>setStaffEmail(e.target.value)} placeholder="staff@example.com"/></label><label>Permission level<select value={staffRole} onChange={e=>setStaffRole(e.target.value)}><option value="manager">{businessConfig.staffRoleMeta?.manager?.label || "Fashion Manager"}</option><option value="sales">{businessConfig.staffRoleMeta?.sales?.label || "Sales"}</option><option value="tailor">{businessConfig.staffRoleMeta?.designer?.label || "Fashion Designer / Production"}</option><option value="institute">{businessConfig.staffRoleMeta?.institute?.label || "Institute Administrator"}</option><option value="instructor">{businessConfig.staffRoleMeta?.instructor?.label || "Instructor"}</option><option value="finance">{businessConfig.staffRoleMeta?.finance?.label || "Finance Officer"}</option></select></label><button className="portal-submit" disabled={busy}>{busy ? "Please wait…" : "Save staff permissions"}</button></form>}
      <section className="customer-management account-security">
        <div className="customer-management-heading"><div><h3>Account security</h3><p>Change your sign-in password after confirming your current password</p></div></div>
        <form className="portal-form" onSubmit={changeMyPassword}>
          <label>Current password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
          <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 8 characters"/></label>
          <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)} placeholder="Enter the new password again"/></label>
          <button className="portal-submit" disabled={busy || !currentPassword || !newPassword || !confirmNewPassword}>{busy ? "Updating password…" : "Change my password"}</button>
          <p className="portal-hint">For your protection, the portal re-checks your current password with Firebase before saving the new one. If your account uses a non-password sign-in provider, use that provider's account-security settings instead.</p>
        </form>
      </section>
      {(!claims.staffRole || claims.superAdmin) && <PrivacyRequestCenter user={user} claims={claims} />}
      {(!claims.staffRole || claims.superAdmin || claims.staffRole === "finance") && <RefundManagement user={user} claims={claims} />}
      {(!claims.staffRole || claims.superAdmin) && <CustomerBenefits user={user} claims={claims} customers={customers} />}
      {(!claims.staffRole || claims.superAdmin) && <ReferralProgramme user={user} claims={claims} />}
      {(claims.superAdmin || claims.staffRole === "manager" || !claims.staffRole) && <CorporateOrderRequests user={user} claims={claims} />}
      <InstituteWorkspace />
      <OperationsInsights claims={claims} orders={orders} appointments={appointments} measurements={allMeasurements} paymentDeclarations={paymentDeclarations} payments={payments} customers={customers} products={products} sales={sales} expenses={expenses} />
      <div className="portal-notice">{claims.superAdmin ? "You have full platform administration access." : claims.staffRole ? "Your staff permissions are active. Tools shown here depend on your assigned role." : "Your customer services are ready. Manage your profile, orders, appointments, measurements, payments and training enquiries here."}</div>
      <button className="portal-submit secondary" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button>
    </> : <>
      <h2>{mode === "register" ? "Create your customer account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h2>
      <p className="portal-subtitle">{mode === "register" ? "Register to access your MR FOP customer account." : mode === "reset" ? "Enter your registered email address and we will request a secure reset link from Firebase." : "Sign in to continue to your account."}</p>
      <form className="portal-form" onSubmit={mode === "reset" ? e => { e.preventDefault(); sendPasswordReset(); } : submit}>
        {mode === "register" && <label>Full name<input required value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Your full name"/></label>}
        <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></label>
        {mode !== "reset" && <label>Password<input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder="At least 8 characters"/></label>}
        <button className="portal-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
      </form>
      {mode === "login" && <p className="portal-switch"><button onClick={()=>{setMode("reset");setError("");setMessage("");}}>Forgot your password?</button></p>}
      {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
      <p className="portal-switch">{mode === "register" ? "Already registered?" : "New to MR FOP?"} <button onClick={()=>{setMode(mode === "register" ? "login" : "register");setError("");setMessage("");}}>{mode === "register" ? "Sign in" : "Create an account"}</button></p>
      {mode === "reset" && <p className="portal-switch"><button onClick={()=>{setMode("login");setError("");setMessage("");}}>Return to sign in</button></p>}
      <p className="portal-hint"><KeyRound size={14}/> Passwords are handled by Firebase Authentication, not stored in the website database.</p>
    </>}
  </section></div>;
}
