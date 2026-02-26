import { useState, useEffect, useMemo } from "react";
import { format } from "date-fns";
import { CalendarIcon, Save, Trash2, ChevronDown, ChevronRight, Landmark, Plus } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import calcAssetsImg from "@/assets/calc-assets.jpg";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { CURRENCY_SYMBOL_MAP, getCurrencySymbol } from "@/lib/currencyUtils";

interface AssetRecord {
  id: string;
  asset_type: string;
  custom_type_name: string;
  ticker: string;
  token_value: string;
  purchase_price: string;
  purchase_date: string;
  quantity: string;
  unit: string;
  current_price: string;
  value_date: string;
  current_value_dollar: number;
  percent_change: number;
  purchase_currency: string;
}

const ASSET_TYPES = ["Crypto", "Shares", "Gold", "Silver", "Real Estate", "Other"];

const ASSET_EMOJIS: Record<string, string> = {
  Crypto: "🪙",
  Shares: "📈",
  Gold: "🥇",
  Silver: "🥈",
  "Real Estate": "🏠",
  Other: "📦",
};

const CURRENCIES = Object.keys(CURRENCY_SYMBOL_MAP);

const AssetValueCalculator = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [assetType, setAssetType] = useState("Crypto");
  const [customTypeName, setCustomTypeName] = useState("");
  const [ticker, setTicker] = useState("");
  const [tokenValue, setTokenValue] = useState("");
  const [savedTickers, setSavedTickers] = useState<string[]>([]);
  const [savedOtherAssets, setSavedOtherAssets] = useState<string[]>([]);
  const [isCustomTicker, setIsCustomTicker] = useState(true);
  const [isCustomOtherAsset, setIsCustomOtherAsset] = useState(true);
  const [newOtherAssetName, setNewOtherAssetName] = useState("");
  const [address, setAddress] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState<Date>(new Date());
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("oz");
  const [currentPrice, setCurrentPrice] = useState("");
  const [valueDate, setValueDate] = useState<Date>(new Date());
  const [savedRecords, setSavedRecords] = useState<AssetRecord[]>([]);
  const [purchaseCurrency, setPurchaseCurrency] = useState("USD");
  const [displayCurrency, setDisplayCurrency] = useState("USD");
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);
  const [loadingRate, setLoadingRate] = useState(false);

  useEffect(() => {
    if (user) {
      fetchRecords();
      fetchSavedTickers();
      fetchSavedOtherAssets();
    }
  }, [user]);

  // Fetch exchange rate when display currency differs from purchase currency
  useEffect(() => {
    if (displayCurrency === purchaseCurrency) {
      setExchangeRate(1);
      return;
    }
    const fetchRate = async () => {
      setLoadingRate(true);
      try {
        const res = await fetch(`https://api.frankfurter.app/latest?from=${purchaseCurrency}&to=${displayCurrency}`);
        const data = await res.json();
        setExchangeRate(data.rates?.[displayCurrency] ?? null);
      } catch {
        setExchangeRate(null);
      }
      setLoadingRate(false);
    };
    fetchRate();
  }, [purchaseCurrency, displayCurrency]);

  const fetchSavedTickers = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("asset_records")
      .select("ticker, asset_type")
      .eq("user_id", user.id);
    if (data) {
      const unique = [...new Set(data.filter(d => d.asset_type === "Crypto").map(d => d.ticker))];
      setSavedTickers(unique);
    }
  };

  const fetchSavedOtherAssets = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("asset_records")
      .select("custom_type_name")
      .eq("user_id", user.id)
      .eq("asset_type", "Other");
    if (data) {
      const unique = [...new Set(data.map(d => d.custom_type_name).filter(Boolean))];
      setSavedOtherAssets(unique);
    }
  };

  const handleAddOtherAsset = () => {
    if (!newOtherAssetName.trim()) return;
    if (!savedOtherAssets.includes(newOtherAssetName.trim())) {
      setSavedOtherAssets(prev => [...prev, newOtherAssetName.trim()]);
    }
    setCustomTypeName(newOtherAssetName.trim());
    setTicker(newOtherAssetName.trim());
    setNewOtherAssetName("");
    setIsCustomOtherAsset(false);
    toast.success(`"${newOtherAssetName.trim()}" added`);
  };

  const fetchRecords = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("asset_records")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setSavedRecords(data as unknown as AssetRecord[]);
  };

  const totalCost = useMemo(() => {
    const price = parseFloat(purchasePrice) || 0;
    const qty = parseFloat(quantity) || 0;
    return price * qty;
  }, [purchasePrice, quantity]);

  const currentTotalValue = useMemo(() => {
    const price = parseFloat(currentPrice) || 0;
    const qty = parseFloat(quantity) || 0;
    return price * qty;
  }, [currentPrice, quantity]);

  const dollarChange = useMemo(() => currentTotalValue - totalCost, [currentTotalValue, totalCost]);
  const percentChange = useMemo(() => {
    if (totalCost === 0) return 0;
    return ((currentTotalValue - totalCost) / totalCost) * 100;
  }, [currentTotalValue, totalCost]);

  const resetForm = () => {
    setTicker("");
    setTokenValue("");
    setPurchasePrice("");
    setPurchaseDate(new Date());
    setQuantity("");
    setUnit("oz");
    setCurrentPrice("");
    setValueDate(new Date());
    setCustomTypeName("");
    setAddress("");
  };

  const handleSave = async () => {
    if (!user) return;
    const effectiveTicker = ["Gold", "Silver"].includes(assetType) ? assetType : assetType === "Real Estate" ? (address || "Real Estate") : ticker;
    if (!effectiveTicker || !purchasePrice || !quantity) {
      toast.error("Please fill in required fields, purchase price, and quantity");
      return;
    }
    if (assetType === "Real Estate" && !address.trim()) {
      toast.error("Please enter the property address");
      return;
    }
    const { error } = await supabase.from("asset_records").insert({
      user_id: user.id,
      asset_type: assetType,
      custom_type_name: assetType === "Other" ? customTypeName : assetType === "Real Estate" ? address : "",
      ticker: effectiveTicker,
      token_value: "",
      purchase_price: purchasePrice,
      purchase_date: format(purchaseDate, "yyyy-MM-dd"),
      quantity,
      unit: ["Gold", "Silver"].includes(assetType) ? unit : "",
      current_price: currentPrice,
      value_date: format(valueDate, "yyyy-MM-dd"),
      current_value_dollar: currentTotalValue,
      percent_change: percentChange,
      purchase_currency: purchaseCurrency,
    });
    if (error) {
      toast.error("Failed to save record");
    } else {
      toast.success("Record saved");
      resetForm();
      fetchRecords();
      fetchSavedOtherAssets();
      fetchSavedTickers();
    }
  };

  const assetDeleteConfirm = useDeleteConfirm();

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("asset_records").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete record");
    } else {
      toast.success("Record deleted");
      fetchRecords();
    }
  };

  const getQuantityLabel = () => {
    switch (assetType) {
      case "Crypto": return "Amount of Tokens Purchased";
      case "Shares": return "Amount of Shares Purchased";
      case "Gold": return `Amount of Gold (${unit})`;
      case "Silver": return `Amount of Silver (${unit})`;
      case "Real Estate": return "Number of Properties";
      default: return "Quantity Purchased";
    }
  };

  const getPriceLabel = () => {
    const sym = getCurrencySymbol(purchaseCurrency);
    switch (assetType) {
      case "Crypto": return `Token Purchase Price (${sym})`;
      case "Shares": return `Purchase Price Per Share (${sym})`;
      case "Gold": return `Purchase Price Per ${unit === "oz" ? "Ounce" : "Gram"} (${sym})`;
      case "Silver": return `Purchase Price Per ${unit === "oz" ? "Ounce" : "Gram"} (${sym})`;
      case "Real Estate": return `Purchase Price (${sym})`;
      default: return `Purchase Price (${sym})`;
    }
  };

  const getCurrentPriceLabel = () => {
    const sym = getCurrencySymbol(purchaseCurrency);
    switch (assetType) {
      case "Crypto": return `Current Token Price (${sym})`;
      case "Shares": return `Current Share Price (${sym})`;
      case "Gold": return `Current Gold Price Per ${unit === "oz" ? "Ounce" : "Gram"} (${sym})`;
      case "Silver": return `Current Silver Price Per ${unit === "oz" ? "Ounce" : "Gram"} (${sym})`;
      case "Real Estate": return `Current Property Value (${sym})`;
      default: return `Current Price (${sym})`;
    }
  };

  const getTickerLabel = () => {
    switch (assetType) {
      case "Crypto": return "Token Ticker";
      case "Shares": return "Share Ticker";
      default: return "Asset Name";
    }
  };

  const pSym = getCurrencySymbol(purchaseCurrency);
  const dSym = getCurrencySymbol(displayCurrency);
  const rate = exchangeRate ?? 1;
  const showConverted = displayCurrency !== purchaseCurrency && exchangeRate !== null;

  return (
    <div className="space-y-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group overflow-hidden"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <img src={calcAssetsImg} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
          <div className="text-left">
            <h3 className="font-semibold text-foreground">💎 Current Value of Assets</h3>
            <p className="text-muted-foreground text-xs mt-0.5">Track and calculate the current value of your investments</p>
          </div>
        </div>
        {isOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />}
      </button>

      {isOpen && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-5">
          {/* Asset Type */}
          <div className="space-y-2">
            <Label>Asset Type</Label>
            <Select value={assetType} onValueChange={(v) => { setAssetType(v); resetForm(); }}>
              <SelectTrigger><SelectValue>{ASSET_EMOJIS[assetType]} {assetType}</SelectValue></SelectTrigger>
              <SelectContent>
                {ASSET_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{ASSET_EMOJIS[t]} {t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {assetType === "Real Estate" && (
            <div className="space-y-2">
              <Label>Property Address</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. 123 Main St, City, State" />
            </div>
          )}

          {assetType === "Other" && (
            <div className="space-y-2">
              <Label>Asset Name</Label>
              {savedOtherAssets.length > 0 && !isCustomOtherAsset ? (
                <div className="flex gap-2">
                  <Select value={customTypeName} onValueChange={(v) => { setCustomTypeName(v); setTicker(v); }}>
                    <SelectTrigger><SelectValue placeholder="Select asset" /></SelectTrigger>
                    <SelectContent>
                      {savedOtherAssets.map((a) => (
                        <SelectItem key={a} value={a}>{a}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={() => { setIsCustomOtherAsset(true); setCustomTypeName(""); setTicker(""); }}>New</Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input value={newOtherAssetName} onChange={(e) => setNewOtherAssetName(e.target.value)} placeholder="e.g. Collectibles" />
                  <Button variant="outline" size="icon" className="shrink-0" onClick={handleAddOtherAsset}><Plus className="w-4 h-4" /></Button>
                  {savedOtherAssets.length > 0 && (
                    <Button variant="outline" size="sm" onClick={() => { setIsCustomOtherAsset(false); setNewOtherAssetName(""); }}>List</Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Ticker - hidden for Gold/Silver/Real Estate */}
          {!["Gold", "Silver", "Real Estate"].includes(assetType) && (
            <div className="space-y-2">
              <Label>{getTickerLabel()}</Label>
              {assetType === "Crypto" && savedTickers.length > 0 && !isCustomTicker ? (
                <div className="flex gap-2">
                  <Select value={ticker} onValueChange={setTicker}>
                    <SelectTrigger><SelectValue placeholder="Select ticker" /></SelectTrigger>
                    <SelectContent>
                      {savedTickers.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={() => { setIsCustomTicker(true); setTicker(""); }}>New</Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder={assetType === "Crypto" ? "e.g. BTC" : assetType === "Shares" ? "e.g. AAPL" : "e.g. Asset Name"} />
                  {assetType === "Crypto" && savedTickers.length > 0 && (
                    <Button variant="outline" size="sm" onClick={() => { setIsCustomTicker(false); setTicker(""); }}>List</Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Gold/Silver unit */}
          {["Gold", "Silver"].includes(assetType) && (
            <div className="space-y-2">
              <Label>Unit of Measurement</Label>
              <Select value={unit} onValueChange={setUnit}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="oz">Ounces (oz)</SelectItem>
                  <SelectItem value="grams">Grams (g)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Purchase Currency */}
          <div className="space-y-2">
            <Label>Purchase Currency</Label>
            <Select value={purchaseCurrency} onValueChange={setPurchaseCurrency}>
              <SelectTrigger>
                <SelectValue>{getCurrencySymbol(purchaseCurrency)} {purchaseCurrency}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>{getCurrencySymbol(c)} {c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Purchase Price */}
          <div className="space-y-2">
            <Label>{getPriceLabel()}</Label>
            <Input type="text" inputMode="decimal" value={purchasePrice} onChange={(e) => { const v = e.target.value; if (/^\d*\.?\d{0,20}$/.test(v) || v === "") setPurchasePrice(v); }} placeholder="0.00" />
          </div>

          {/* Purchase Date */}
          <div className="space-y-2">
            <Label>Date of Purchase</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !purchaseDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {purchaseDate ? format(purchaseDate, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={purchaseDate} onSelect={(d) => d && setPurchaseDate(d)} initialFocus className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>

          {/* Quantity */}
          <div className="space-y-2">
            <Label>{getQuantityLabel()}</Label>
            <Input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" />
          </div>

          {/* Total Cost */}
          {totalCost > 0 && (
            <div className="bg-muted/50 rounded-lg p-3 text-sm">
              <span className="text-muted-foreground">Total Purchase Cost:</span>{" "}
              <span className="font-bold font-mono text-foreground">
                {pSym}{totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              {showConverted && (
                <span className="text-muted-foreground ml-2">
                  ≈ {dSym}{(totalCost * rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </div>
          )}

          <div className="border-t border-border pt-4 space-y-4">
            <h4 className="font-semibold text-foreground text-sm">Current Valuation</h4>

            {/* Current Price */}
            <div className="space-y-2">
              <Label>{getCurrentPriceLabel()}</Label>
              <Input type="number" value={currentPrice} onChange={(e) => setCurrentPrice(e.target.value)} placeholder="0.00" />
            </div>

            {/* Value Date */}
            <div className="space-y-2">
              <Label>Valuation Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !valueDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {valueDate ? format(valueDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={valueDate} onSelect={(d) => d && setValueDate(d)} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>

            {/* Display Currency */}
            <div className="space-y-2">
              <Label>View Value In</Label>
              <Select value={displayCurrency} onValueChange={setDisplayCurrency}>
                <SelectTrigger>
                  <SelectValue>{getCurrencySymbol(displayCurrency)} {displayCurrency}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{getCurrencySymbol(c)} {c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {loadingRate && <p className="text-xs text-muted-foreground">Fetching rate...</p>}
              {showConverted && !loadingRate && (
                <p className="text-xs text-muted-foreground">
                  1 {purchaseCurrency} = {rate.toFixed(4)} {displayCurrency}
                </p>
              )}
            </div>

            {/* Results */}
            {currentTotalValue > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Current Value ({purchaseCurrency})</p>
                  <p className="text-lg font-bold font-mono text-foreground">
                    {pSym}{currentTotalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  {showConverted && (
                    <p className="text-sm font-mono text-muted-foreground mt-0.5">
                      ≈ {dSym}{(currentTotalValue * rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {displayCurrency}
                    </p>
                  )}
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Change ({purchaseCurrency})</p>
                  <p className={cn("text-lg font-bold font-mono", dollarChange >= 0 ? "text-profit" : "text-loss")}>
                    {dollarChange >= 0 ? "+" : ""}{pSym}{Math.abs(dollarChange).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    <span className="text-sm ml-2">
                      ({percentChange >= 0 ? "+" : ""}{percentChange.toFixed(2)}%)
                    </span>
                  </p>
                  {showConverted && (
                    <p className={cn("text-sm font-mono mt-0.5", dollarChange >= 0 ? "text-profit/70" : "text-loss/70")}>
                      ≈ {dollarChange >= 0 ? "+" : ""}{dSym}{Math.abs(dollarChange * rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {displayCurrency}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Save Button */}
          <Button onClick={handleSave} className="w-full gap-2">
            <Save className="w-4 h-4" />
            Save Record
          </Button>

          {/* Saved Records */}
          {savedRecords.length > 0 && (
            <div className="border-t border-border pt-4 space-y-3">
              <h4 className="font-semibold text-foreground text-sm">Saved Records</h4>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {savedRecords.map((r) => {
                  const displayType = r.asset_type === "Other" && r.custom_type_name ? r.custom_type_name : r.asset_type === "Real Estate" && r.custom_type_name ? `Real Estate - ${r.custom_type_name}` : r.asset_type;
                  const recSym = getCurrencySymbol(r.purchase_currency || "USD");
                  return (
                    <div key={r.id} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <span className="font-medium text-foreground">{r.ticker}</span>
                        <span className="text-muted-foreground ml-2">({displayType})</span>
                        <span className="text-muted-foreground ml-2">×{r.quantity}{r.unit ? ` ${r.unit}` : ""}</span>
                        <span className="text-muted-foreground ml-1 text-xs">{r.purchase_currency || "USD"}</span>
                        <span className={cn("ml-2 font-mono font-bold", r.percent_change >= 0 ? "text-profit" : "text-loss")}>
                          {r.percent_change >= 0 ? "+" : ""}{r.percent_change.toFixed(2)}%
                        </span>
                      </div>
                      <button onClick={() => assetDeleteConfirm.requestDelete(r.id)} className="ml-2 p-1 text-muted-foreground hover:text-loss transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      <DeleteConfirmDialog open={assetDeleteConfirm.isOpen} onOpenChange={() => assetDeleteConfirm.cancelDelete()} onConfirm={() => assetDeleteConfirm.confirmDelete(handleDelete)} title="Delete Asset Record" description="Are you sure you want to delete this asset record? This action cannot be undone." />
    </div>
  );
};

export default AssetValueCalculator;
