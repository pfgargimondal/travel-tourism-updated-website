import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import "./FlightDetails.css";
import http from "../../../http";
import Loader from "../../../component/Loader/Loader";
import { FlightSeats } from "./Components/FlightSeats";
import { AdultFields } from "./Components/AdultFields";
import { ChildFields } from "./Components/ChildFields";
import { InfantsFields } from "./Components/InfantsFields";
import { Meal } from "./Components/Meal";
import { useAuth } from "../../../context/AuthContext";

export const FlightDetails = () => {
  const navigate = useNavigate();
  const { user, isLoggedIn, setLoginRegModal } = useAuth();
  const [loading, setLoading] = useState(false);
  const [imprtntInfoModal, setImprtntInfoModal] = useState(false);
  const [allCouponModal, setAllCouponModal] = useState(false);
  const [flightRePrice, setflightRePrice] = useState(null);
  const [ssrData, setSsrData] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [selectedSSR, setSelectedSSR] = useState({});
  const [selectedPassenger, setSelectedPassenger] = useState(null);
  // const [flightBookingModal, setFlightBookingModal] = useState(false);
  const [flightDetailsShowMoreToggle, setFlightDetailsShowMoreToggle] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [buttonExists, setButtonExists] = useState(false);
  const [insuranceBenefitsModal, setInsuranceBenefitsModal] = useState(false);
  const { flightId } = useParams();
  const location = useLocation();


  // 0 = Flight Itinerary, 1 = Passenger Details (starting step), 2 = Review, 3 = Payments
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behaviour: "smooth"
    });
  }, [current]);

  // eslint-disable-next-line
  const next = () => setCurrent((c) => Math.min(c + 1, steps.length - 1));
  // eslint-disable-next-line
  const prev = () => setCurrent((c) => Math.max(c - 1, 0));

  const steps = [
    { label: "First Step", title: "Flight Itinerary" },
    { label: "Second Step", title: "Passenger Details" },
    { label: "Third Step", title: "Review" },
    { label: "Finish Step", title: "Payments" },
  ];

  const Check = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );

  const Dot = () => <span className="bs-dot" />;



  const storedData = sessionStorage.getItem(`flightDetails_${flightId}`);

  const state = location.state || (storedData ? JSON.parse(storedData) : null);

  const search_key = state?.search_key;
  const flight = state?.flight;
  const fareId = state?.fareId;

  const adults = state?.adults;
  const children = state?.children;
  const infants = state?.infants;
  const cabinClass = state?.cabinClass;
  const fareDetailsData = state?.apiFareDetails;
  const tripType = state?.tripType;


  const cabinClassMap = {
    0: "Economy",
    3: "Premium Economy",
    1: "Business",
    2: "First Class",
  };

  const cabinClassName = cabinClassMap[cabinClass] || "Economy";

  const adultCount = adults || 1;
  const childCount = children || 0;
  const infantCount = infants || 0;


  const [fareRuleModal, setFareRuleModal] = useState(false);
  const [activeTab, setActiveTab] = useState("cancel");
  const [addBaggageModal, setAddBaggageModal] = useState(false);

  const [domesticCategoryId, setDomesticCategoryId] = useState("");
  const [tripTypeId, setTripTypeId] = useState("");

  const [insuranceAges, setInsuranceAges] = useState({
    adults: [],
    children: [],
    infants: [],
  });

  const [insurancePlans, setInsurancePlans] = useState([]);
  const [selectedInsurancePlan, setSelectedInsurancePlan] = useState(null);

  const [insuranceLoading, setInsuranceLoading] = useState(false);
  const [insuranceError, setInsuranceError] = useState("");

  const [insuranceSelected, setInsuranceSelected] = useState(false);
  const [showInsurancePlans, setShowInsurancePlans] = useState(false);

  const [countryCode, setCountryCode] = useState([]);
  const [couponCode, setCouponCode] = useState([]);
  const [couponInput, setCouponInput] = useState("");
  const [selectedCoupon, setSelectedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");

  const [showGST, setShowGST] = useState(false);
  const [gstNumber, setGstNumber] = useState("");
  const [companyName, setcompanyName] = useState("");

  const [showCabinBaggage, setShowCabinBaggage] = useState(false);
  const [showCheckinBaggage, setShowCheckinBaggage] = useState(false);

  const [seatMap, setSeatMap] = useState([]);
  const [showSeatMealSection, setShowSeatMealSection] = useState(false);
  const [isSeatSelectionComplete, setIsSeatSelectionComplete] = useState(false);

  const [activeSeatMealTab, setActiveSeatMealTab] = useState();

  const [selectedMeals, setSelectedMeals] = useState({});
  const [activeMealFilter, setActiveMealFilter] = useState("all");
  const [activeMealPassenger, setActiveMealPassenger] = useState(0);

  const [showSeatRecommendationModal, setShowSeatRecommendationModal] = useState(false);
  const [assignedRecommendedSeats, setAssignedRecommendedSeats] = useState([]);
  const [seatRecommendationError, setSeatRecommendationError] = useState("");

  const [selectedExtraAddOns, setSelectedExtraAddOns] = useState([]);
  // const [seatSelectionSkipped, setSeatSelectionSkipped] = useState(false);
  // const [mealSelectionSkipped, setMealSelectionSkipped] = useState(false);
 

  useEffect(() => {
    const fetchCountryCode = async () => {
      try {
        setLoading(true);

        const response = await http.get("/fetch-countries-code");

        setCountryCode(response.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchCountryCode();
  }, []);

  useEffect(() => {
    const detectUserCountry = async () => {
        try {
            const response = await fetch("https://ipapi.co/json/");
            const data = await response.json();

            const phoneCode = data.country_calling_code;

            if (!phoneCode || !countryCode?.length) return;

            const matchedCountry = countryCode.find(
                (country) => country.phone_code === phoneCode
            );

            if (matchedCountry) {
                setBillingDetails((prev) => ({
                    ...prev,
                    billingCountryCode: prev.billingCountryCode || matchedCountry.phone_code,
                }));
            }
        } catch (error) {
            console.error("Unable to detect country:", error);
        }
    };
    if (countryCode?.length) {
        detectUserCountry();
    }
  }, [countryCode]);

  useEffect(() => {
    const detectAdultCountry = async () => {
        try {
            const response = await fetch("https://ipapi.co/json/");
            const data = await response.json();

            const phoneCode = data.country_calling_code;

            if (!phoneCode || !countryCode?.length) return;

            const matchedCountry = countryCode.find(
                (country) => country.phone_code === phoneCode
            );

            if (!matchedCountry) return;

            setAdultForms((prevAdults) =>
                prevAdults.map((adult) => ({
                    ...adult,
                    countryCode:
                        adult.countryCode || matchedCountry.phone_code,
                }))
            );
        } catch (error) {
            console.error("Unable to detect adult country:", error);
        }
    };
    if (countryCode?.length) {
        detectAdultCountry();
    }
  }, [countryCode]);

  useEffect(() => {
    const fetchAsegoTripType = async () => {
      try {
        const response = await http.get("/asego/categories/tripType");

        const tripTypes = response.data.data || [];

        const selectedTripType = tripTypes.find((item) => {
          if (Number(tripType) === 0) {
            return item.name === "Single Trip";
          }

          if (Number(tripType) === 2) {
            return item.name === "Multi Trip";
          }

          return false;
        });

        setTripTypeId(selectedTripType?.id || "");

      } catch (error) {
        console.error("Trip Type API Error:", error);
      }
    };

    fetchAsegoTripType();
  }, [tripType]);

  useEffect(() => {
    const fetchNationCategory = async () => {
      try {
        const response = await http.get("/asego/categories");

        const domestic = response.data.data.find(
          (item) => item.name === "Domestic"
        );

        setDomesticCategoryId(domestic?.id || "");

      } catch (error) {
        console.error("Category API Error:", error);
      }
    };

    fetchNationCategory();
  }, []);



  useEffect(() => {
    const fetchFlightDetails = async () => {
      try {
        setLoading(true);
        const [repriceRes, ssrRes] = await Promise.all([
          http.post("/flight-reprice-details", {
            fare_id: fareId,
            search_key,
            Flight_Key: flight.Flight_Key,
          }),
          http.post("/flight-get-ssr", {
            search_key,
            Flight_Key: flight.Flight_Key,
          }),
        ]);

        // console.log(repriceRes.data);
        // console.log(ssrRes.data);

        setflightRePrice(repriceRes.data.rePriceDetails);
        setSsrData(ssrRes.data.ssrDetails.SSRFlightDetails);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (fareId && search_key && flight?.Flight_Key) {
      fetchFlightDetails();
    } else {
      console.log("Missing values");
    }
  }, [fareId, search_key, flight?.Flight_Key]);


  const parseDate = (dateStr) => {
    if (!dateStr) return null;

    const [datePart, timePart] = dateStr.split(" ");
    const [month, day, year] = datePart.split("/");

    return new Date(`${year}-${month}-${day}T${timePart}`);
  };


  useEffect(() => {
    setInsuranceAges({
      adults: Array.from(
        { length: Number(adults || 0) },
        () => ""
      ),
      children: Array.from(
        { length: Number(children || 0) },
        () => ""
      ),
      infants: Array.from(
        { length: Number(infants || 0) },
        () => ""
      ),
    });

    setInsurancePlans([]);
    setSelectedInsurancePlan(null);
    setShowInsurancePlans(false);
    setInsuranceSelected(false);

  }, [adults, children, infants]);

  const handleInsuranceAgeChange = (type, index, value) => {
    setInsuranceAges((prev) => {
      const updated = [...prev[type]];

      updated[index] = value;

      return {
        ...prev,
        [type]: updated,
      };
    });
  };

  useEffect(() => {
    const html = document.querySelector("html");

    imprtntInfoModal
      ? html.classList.add("overflow-hidden")
      : html.classList.remove("overflow-hidden");

    return () => {
      html.classList.remove("overflow-hidden");
    };
  }, [imprtntInfoModal]);
  // eslint-disable-next-line
  const handleImprtntInfoModalToggle = () => {
    setImprtntInfoModal((prev) => !prev);
  };

  useEffect(() => {
    const html = document.querySelector("html");

    allCouponModal
      ? html.classList.add("overflow-hidden")
      : html.classList.remove("overflow-hidden");

    return () => {
      html.classList.remove("overflow-hidden");
    };
  }, [allCouponModal]);

  const handleAllModalToggle = () => {
    setAllCouponModal((prev) => !prev);
  };

  const repriceFlight = flightRePrice?.AirRepriceResponses?.[0]?.Flight;

  const isBlockAllowed = repriceFlight?.Block_Ticket_Allowed;

  const fare = repriceFlight?.Fares?.[0];

  const allfareDetails = fare?.FareDetails || [];

  const fareDetail = fare?.FareDetails?.[0];

  const segment = repriceFlight?.Segments?.[0];
  // const cancellationCharges = fareDetail?.CancellationCharges || [];

  const paxRules =
    flightRePrice?.AirRepriceResponses?.[0]?.Required_PAX_Details || [];

  const cancellationCharges = (() => {
    const grouped = {};

    (allfareDetails || []).forEach((passenger) => {
      // Get passenger's total fare safely
      const passengerFare = Number(passenger?.Total_Amount ?? 0);

      (passenger?.CancellationCharges || []).forEach((charge) => {
        // Create a unique key for each cancellation duration
        const key = [
          charge?.DurationFrom,
          charge?.DurationTo,
          charge?.DurationTypeFrom,
          charge?.DurationTypeTo,
        ].join("-");

        // Initialize the group if it doesn't exist
        if (!grouped[key]) {
          grouped[key] = {
            ...charge,
            totalValue: 0,
          };
        }

        // Safely convert cancellation charge value to a number
        const chargeValue = Number(charge?.Value ?? 0);

        let penalty = 0;

        if (
          Number.isFinite(passengerFare) &&
          Number.isFinite(chargeValue)
        ) {
          if (Number(charge?.ValueType) === 1) {
            // Percentage-based cancellation charge
            penalty = (passengerFare * chargeValue) / 100;
          } else {
            // Fixed cancellation charge
            penalty = chargeValue;
          }
        }

        // Add this passenger's penalty to the matching duration
        grouped[key].totalValue += penalty;
      });
    });

    // Return grouped cancellation charges
    return Object.values(grouped);
  })();

  // eslint-disable-next-line
  const formatTotalPenalty = (item) => {
    return `₹${Number(item.totalValue || 0).toLocaleString("en-IN")}`;
  };

  const adultRule = paxRules.find((x) => Number(x?.Pax_type) === 0);
  const childRule = paxRules.find((x) => Number(x?.Pax_type) === 1);
  const infantRule = paxRules.find((x) => Number(x?.Pax_type) === 2);

  const emptyPassenger = {
    // Basic details
    title: "",
    firstName: "",
    lastName: "",
    gender: "",

    // Contact
    countryCode: "+91",
    mobile: "",
    email: "",

    // Date / age
    dob: "",
    age: "",

    // Nationality
    nationality: "",

    // Passport
    passportNumber: "",
    passportCountry: "",
    passportExpiry: "",

    // PAN
    panCardNo: "",

    // ID proof
    idProofNumber: "",

    // Student
    studentId: "",

    // Defence
    defenceServiceId: "",
    defenceIssueDate: "",
    defenceExpiryDate: "",

    // SSR
    mandatorySSR: "",

    // Frequent flyer
    airline: "",
    ffNumber: "",
    showFF: false,
  };

  const [adultForms, setAdultForms] = useState([]);
  const [childForms, setChildForms] = useState([]);
  const [infantForms, setInfantForms] = useState([]);

  const handleAddAdult = () => {
    if (adultForms.length >= adultCount) {
      return;
    }

    setAdultForms((prev) => [
      ...prev,
      {
        ...emptyPassenger,
      },
    ]);
  };

  const handleRemoveAdult = (index) => {
    setAdultForms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAdultChange = (index, field, value) => {
    setAdultForms((prev) =>
      prev.map((passenger, i) =>
        i === index
          ? {
              ...passenger,
              [field]: value,
            }
          : passenger,
      ),
    );
  };

  const handleAddChild = () => {
    if (childForms.length >= childCount) {
      return;
    }

    setChildForms((prev) => [
      ...prev,
      {
        ...emptyPassenger,
      },
    ]);
  };

  const handleRemoveChild = (index) => {
    setChildForms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChildChange = (index, field, value) => {
    setChildForms((prev) =>
      prev.map((passenger, i) =>
        i === index
          ? {
              ...passenger,
              [field]: value,
            }
          : passenger,
      ),
    );
  };

  const handleAddInfant = () => {
    if (infantForms.length >= infantCount) {
      return;
    }

    setInfantForms((prev) => [
      ...prev,
      {
        ...emptyPassenger,
      },
    ]);
  };

  const handleRemoveInfant = (index) => {
    setInfantForms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleInfantChange = (index, field, value) => {
    setInfantForms((prev) =>
      prev.map((passenger, i) =>
        i === index
          ? {
              ...passenger,
              [field]: value,
            }
          : passenger,
      ),
    );
  };

  const toggleFF = (type, index) => {
    if (type === "adult") {
      const data = [...adultForms];
      data[index].showFF = !data[index].showFF;
      setAdultForms(data);
    }
    if (type === "child") {
      const data = [...childForms];
      data[index].showFF = !data[index].showFF;
      setChildForms(data);
    }
    if (type === "infant") {
      const data = [...infantForms];
      data[index].showFF = !data[index].showFF;
      setInfantForms(data);
    }
  };

  const mealsType = ["COMPLIMENTORY_MEALS", "MEALS"];

  const mealsList =
    ssrData?.[0]?.SSRDetails?.filter((item) =>
      mealsType.includes(item.SSR_TypeName),
    ) || [];

  const [billingDetails, setBillingDetails] = useState({
    billingCountryCode: "",
    billingDistrict: "",
    billingCity: "",
    billingPincode: "",
    billingAddress: "",
    billingMobile: "",
    billingEmail: "",
    billingState: "West Bengal",
  });

  const [saveBilling, setSaveBilling] = useState(false);
  const [billingError, setBillingError] = useState("");

  const validatePassengerDetails = () => {
    // =========================
    // ADULT
    // =========================
    for (let i = 0; i < adultForms.length; i++) {
      const passenger = adultForms[i];

      if (adultRule) {
        if (adultRule.Title && !passenger.title?.trim()) {
          return false;
        }

        if (adultRule.First_Name && !passenger.firstName?.trim()) {
          return false;
        }

        if (adultRule.Last_Name && !passenger.lastName?.trim()) {
          return false;
        }

        if (adultRule.Gender && !passenger.gender?.trim()) {
          return false;
        }

        if (adultRule.DOB && !passenger.dob) {
          return false;
        }

        if (adultRule.Age && !passenger.Age?.trim()) {
          return false;
        }

        if (adultRule.Nationality && !passenger.Nationality?.trim()) {
          return false;
        }

        if (adultRule.Passport_Number && !passenger.Passport_Number?.trim()) {
          return false;
        }

        if (adultRule.passportExpiry && !passenger.passportExpiry?.trim()) {
          return false;
        }

        if (
          adultRule.Passport_Issuing_Country &&
          !passenger.Passport_Issuing_Country?.trim()
        ) {
          return false;
        }

        if (adultRule.PanCard_No && !passenger.PanCard_No?.trim()) {
          return false;
        }

        if (adultRule.IdProof_Number && !passenger.IdProof_Number?.trim()) {
          return false;
        }

        if (adultRule.Student_Id && !passenger.Student_Id?.trim()) {
          return false;
        }

        if (adultRule.DefenceServiceId && !passenger.DefenceServiceId?.trim()) {
          return false;
        }

        if (adultRule.DefenceIssueDate && !passenger.DefenceIssueDate?.trim()) {
          return false;
        }

        if (
          adultRule.DefenceExpiryDate &&
          !passenger.DefenceExpiryDate?.trim()
        ) {
          return false;
        }

        if (adultRule.Mandatory_SSRs && !passenger.Mandatory_SSRs?.trim()) {
          // return false;
        }
      }
    }

    // =========================
    // CHILD
    // =========================
    for (let i = 0; i < childForms.length; i++) {
      const passenger = childForms[i];

      if (childRule) {
        if (childRule.Title && !passenger.title?.trim()) {
          return false;
        }

        if (childRule.First_Name && !passenger.firstName?.trim()) {
          return false;
        }

        if (childRule.Last_Name && !passenger.lastName?.trim()) {
          return false;
        }

        if (childRule.DOB && !passenger.dob) {
          return false;
        }
      }
    }

    // =========================
    // INFANT
    // =========================
    for (let i = 0; i < infantForms.length; i++) {
      const passenger = infantForms[i];

      if (infantRule) {
        if (infantRule.Title && !passenger.title?.trim()) {
          return false;
        }

        if (infantRule.First_Name && !passenger.firstName?.trim()) {
          return false;
        }

        if (infantRule.Last_Name && !passenger.lastName?.trim()) {
          return false;
        }

        if (infantRule.DOB && !passenger.dob) {
          return false;
        }
      }
    }

    return true;
  };

  const handleContinue = () => {
    // Clear previous billing error
    setBillingError("");
    const isPassengerValid = validatePassengerDetails();

    if (!isPassengerValid) {
      setBillingError("Please fill in all required passenger details correctly.");
      return;
    }

    if (!billingDetails.billingCountryCode) {
      setBillingError("Please select billing country code.");
      return;
    }

    if (!billingDetails.billingAddress) {
      setBillingError("Please enter billing address.");
      return;
    }

    if (billingDetails.billingPincode.length < 6) {
      setBillingError("Please enter a valid billing pincode.");
      return;
    }

    if (!billingDetails.billingMobile) {
      setBillingError("Please enter billing mobile number.");
      return;
    }

    if (billingDetails.billingMobile.length < 10) {
      setBillingError("Please enter a valid billing mobile number.");
      return;
    }

    if (!billingDetails.billingEmail) {
      setBillingError("Please enter billing email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(billingDetails.billingEmail)) {
      setBillingError("Please enter a valid billing email address.");
      return;
    }

    if (!billingDetails.billingState) {
      setBillingError("Please select billing state.");
      return;
    }

    if (!saveBilling) {
      setBillingError(
        "Please check the confirmation box to save your billing details and continue.",
      );
      return;
    }

    handlePassengerDetails();
  };

  const handlePassengerDetails = async () => {
    if (!saveBilling) {
      return;
    }

    setLoading(true);
    try {
      const passengerDetails = {
        adults: adultForms,
        children: childForms,
        infants: infantForms,
        gst: {
          enabled: showGST,
          gstNumber: showGST ? gstNumber : "",
          companyName: showGST ? companyName : "",
        },
      };
      const requestData = {
        adults: adultForms,
        children: childForms,
        infants: infantForms,
        gst_number: showGST ? gstNumber : "",
        company_name: showGST ? companyName : "",
        flight_key: repriceFlight?.Flight_Key || "",
        search_key: search_key || "",
      };

      const response = await http.post("/get-seatMap-details", requestData, {
        headers: {
          "Content-Type": "application/json",
        },
      });

      const responseData = response.data.data;

      // setSeatMap(responseData.AirSeatMaps);
      const airSeatMaps = responseData?.AirSeatMaps;

      const seatAvailable =
        Array.isArray(airSeatMaps) && airSeatMaps.length > 0;

      if (seatAvailable) {
        setSeatMap(airSeatMaps);
      } else {
        setSeatMap([]);
      }

      // Meal availability
      const mealAvailable = Array.isArray(mealsList) && mealsList.length > 0;

      console.log("Seat Available:", seatAvailable);
      console.log("Meal Available:", mealAvailable);

      if (!seatAvailable && !mealAvailable) {
        // NO SEAT + NO MEAL
        setShowSeatMealSection(false);

        // Open booking modal directly
        // setFlightBookingModal(true);

        return;
      }

      // At least one is available
      setShowSeatMealSection(true);

      // Seat available → show Seat first
      if (seatAvailable) {
        setActiveSeatMealTab("seats");
        setShowSeatRecommendationModal(true);
      }
      // Only meal available → show Meal first
      else if (mealAvailable) {
        setActiveSeatMealTab("meals");
      }

      localStorage.setItem(
        "savedPassengerDetails",
        JSON.stringify(passengerDetails),
      );
    } catch (error) {
      console.error(
        "Passenger API error:",
        error.response?.data || error.message,
      );
    } finally {
      setLoading(false);
    }
  };


  const handleSeatSkip = () => {
    console.log("User skipped seat selection");

    // Clear selected seats
    setSelectedSeats([]);

    // Mark seat selection as completed
    setIsSeatSelectionComplete(true);

    // Close seat recommendation popup
    setShowSeatRecommendationModal(false);

    // Go to Meals if available
    if (hasMeal) {
      setShowSeatMealSection(true);
      setActiveSeatMealTab("meals");
      return;
    }

    // No Meals → go to Extra Add-ons if available
    if (hasExtraAddOn) {
      setShowSeatMealSection(true);
      setActiveSeatMealTab("extraAddOns");
      return;
    }

    // No Meals + No Extra Add-ons → continue to booking
    setShowSeatMealSection(false);
    handleSeatMealContinue();
  };


  const handleMealSkip = () => {
    console.log("User skipped meal selection");

    // Clear selected meals
    setSelectedMeals({});

    // Go to Extra Add-ons if available
    if (hasExtraAddOn) {
      setShowSeatMealSection(true);
      setActiveSeatMealTab("extraAddOns");
      return;
    }

    // No Extra Add-ons → continue to booking
    setShowSeatMealSection(false);
    handleSeatMealContinue();
  };

  const handleChooseSeat = () => {
    console.log("User wants to choose seat manually");

    // Close recommendation popup
    setShowSeatRecommendationModal(false);

    // Open seat/meal section
    setShowSeatMealSection(true);

    // Open seat tab
    setActiveSeatMealTab("seats");
  };

  const handleAcceptRecommendedSeat = (recommendedSeats) => {
    console.log("Recommended seats:", recommendedSeats);

    setSeatRecommendationError("");

    if (!recommendedSeats) {
        setSeatRecommendationError(
            "No recommended seats are available. Please choose your seats manually."
        );
        return;
    }

    const recommendations = Array.isArray(recommendedSeats)
        ? recommendedSeats
        : [recommendedSeats];

    /*
     * Create passengers.
     *
     * PaxType:
     * 0 = Adult
     * 1 = Child
     * 2 = Infant
     */
    const passengers = [];

    for (let i = 0; i < Number(adultCount || 0); i++) {
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 0,
            type: "Adult"
        });
    }

    for (let i = 0; i < Number(childCount || 0); i++) {
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 1,
            type: "Child"
        });
    }

    for (let i = 0; i < Number(infantCount || 0); i++) {
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 2,
            type: "Infant"
        });
    }

    // Infants normally do not require a seat.
    // Do not add infants to the seat-selection list.

    /*
     * Get all actual seats from the original seat map.
     */
    const getAllSeatDetails = (obj) => {
        if (!obj) {
            return [];
        }

        if (Array.isArray(obj)) {
            return obj.flatMap(item =>
                getAllSeatDetails(item)
            );
        }

        if (
            obj.Seat_Details &&
            Array.isArray(obj.Seat_Details)
        ) {
            return obj.Seat_Details;
        }

        return Object.values(obj).flatMap(value =>
            value &&
            typeof value === "object"
                ? getAllSeatDetails(value)
                : []
        );
    };

    const allSeatDetails = getAllSeatDetails(seatMap);

    /*
     * Keep track of seats already assigned.
     * The same seat must not be assigned to two passengers.
     */
    const usedSeatNames = new Set();

    const selectedRecommendedSeats = [];
    /*
     * Assign recommendations passenger by passenger.
     */
    passengers.forEach((passenger) => {

        const recommendation = recommendations.find(
            seat =>
                !usedSeatNames.has(seat?.SSR_TypeName) &&
                Array.isArray(seat?.ApplicablePaxTypes) &&
                seat.ApplicablePaxTypes.includes(
                    passenger.paxType
                )
        );


        if (!recommendation) {
            console.log(
                `No recommended seat for ${passenger.type} ${passenger.paxId}`
            );
            return;
        }

        const seatName = recommendation?.SSR_TypeName;

        /*
         * Mark this recommendation as used.
         */
        usedSeatNames.add(seatName);

        /*
         * Find the actual seat in the original seat map.
         */
        const actualSeat = allSeatDetails.find(
            seat =>
                seat?.SSR_TypeName === seatName
        );

        if (!actualSeat) {
            console.log(
                "Recommended seat not found in seat map:",
                seatName
            );
            return;
        }

        const match =
            actualSeat?.SSR_TypeName?.match(
                /^(\d+)([A-F])/
            );

        if (!match) {
            return;
        }

        const selectedSeat = {
            id: actualSeat.SSR_TypeName,
            row: Number(match[1]),
            column: match[2],
            status: Number(actualSeat.SSR_Status),
            amount: Number(
                actualSeat.Total_Amount || 0
            ),
            currency:
                actualSeat.Currency_Code,
            ssrKey:
                actualSeat.SSR_Key,
            type:
                actualSeat.SSR_TypeName,
            description:
                actualSeat.SSR_TypeDesc,
            flightId:
                actualSeat.Flight_ID,
            segmentId:
                actualSeat.Segment_Id,
            applicablePaxTypes:
                actualSeat.ApplicablePaxTypes || [],
            // Correct passenger assignment
            paxId: passenger.paxId,
            paxType: passenger.paxType,
            passengerType: passenger.type,
            isRecommended: true
        };

        selectedRecommendedSeats.push(
            selectedSeat
        );
    });

    console.log(
        "Selected recommended seats:",
        selectedRecommendedSeats
    );

    /*
     * Required seats = Adults + Children.
     * Infants do not require a seat.
     */
    const totalRequiredSeats =
        Number(adultCount || 0) +
        Number(childCount || 0) + Number(infantCount || 0);

    /*
     * Only update selectedSeats.
     * NEVER replace seatMap.
     */
    setSelectedSeats(
        selectedRecommendedSeats
    );

    setIsSeatSelectionComplete(
        selectedRecommendedSeats.length === totalRequiredSeats
    );

    setShowSeatRecommendationModal(false);

    /*
     * Continue to meals / booking.
     */
    if (hasMeal) {
        setShowSeatMealSection(true);
        setActiveSeatMealTab("meals");
        return;
    }

    handleSeatMealContinue();
  };

  const recommendedSeats = useMemo(() => {
    const allSeats =
        seatMap?.[0]?.Seat_Segments
            ?.flatMap((segment) => segment?.Seat_Row || [])
            ?.flatMap((row) => row?.Seat_Details || []) || [];

    return allSeats
        .filter(
            (seat) =>
                seat?.SSR_TypeDesc
                    ?.toUpperCase()
                    ?.startsWith("SEAT") &&
                Number(seat?.SSR_Status) === 1
        )
        .sort(
            (a, b) =>
                Number(a?.Total_Amount || 0) -
                Number(b?.Total_Amount || 0)
        )
        .slice(
            0,
            Number(adultCount || 0) +
                Number(childCount || 0)
        );
  }, [seatMap, adultCount, childCount]);


  const generatePassengerRecommendations = useCallback(() => {
    console.log(
        "Generating passenger recommendations:",
        recommendedSeats
    );

    /*
     * -----------------------------------------
     * CREATE PASSENGER LIST
     * -----------------------------------------
     *
     * PaxType:
     * 0 = Adult
     * 1 = Child
     * 2 = Infant
     *
     * Infants are NOT added here because
     * infants normally do not require seats.
     */

    const passengers = [];

    for (let i = 0; i < Number(adultCount || 0); i++) {
      const passenger = adultForms?.[i];
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 0,
            type: "Adult",
            name: `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim()
        });
    }

    for (let i = 0; i < Number(childCount || 0); i++) {
        const passenger = childForms?.[i];
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 1,
            type: "Child",
            name: `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim()
        });
    }

    for (let i = 0; i < Number(infantCount || 0); i++) {
      const passenger = infantForms?.[i];
        passengers.push({
            paxId: passengers.length + 1,
            paxType: 2,
            type: "Infant",
            name: `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim()
        });
    }

    console.log("Passengers:", passengers);

    /*
     * -----------------------------------------
     * VARIABLES
     * -----------------------------------------
     */

    const usedSeats = new Set();

    const assignedSeats = [];

    const missingPassengers = [];

    /*
     * -----------------------------------------
     * ASSIGN RECOMMENDED SEAT
     * PASSENGER BY PASSENGER
     * -----------------------------------------
     */

    passengers.forEach((passenger) => {
        console.log(
            `Finding seat for ${passenger.type} ${passenger.paxId}`,
            {
                paxType: passenger.paxType,
            }
        );

        /*
         * Find the first recommended seat which:
         *
         * 1. Has not already been assigned
         * 2. Supports this passenger type
         */

        const recommendation = recommendedSeats.find((seat) => {
            const seatName = seat?.SSR_TypeName;

            /*
             * Don't assign same seat twice
             */
            if (usedSeats.has(seatName)) {
                return false;
            }

            /*
             * Get ApplicablePaxTypes
             */
            const applicablePaxTypes = Array.isArray(
                seat?.ApplicablePaxTypes
            )
                ? seat.ApplicablePaxTypes
                : [];

            console.log(
                "Checking seat:",
                {
                    seat: seatName,
                    passenger: `${passenger.type} ${passenger.paxId}`,
                    passengerPaxType: passenger.paxType,
                    applicablePaxTypes,
                }
            );

            /*
             * -----------------------------------------
             * IMPORTANT VALIDATION
             * -----------------------------------------
             *
             * Adult = 0
             * Child = 1
             * Infant = 2
             *
             * Example:
             *
             * ApplicablePaxTypes = [0]
             * Passenger paxType = 0
             *
             * TRUE -> seat can be assigned
             *
             * ApplicablePaxTypes = [0]
             * Passenger paxType = 1
             *
             * FALSE -> don't assign
             */

            if (
                !applicablePaxTypes.includes(
                    passenger.paxType
                )
            ) {
                console.log(
                    `Seat ${seatName} is NOT allowed for ${passenger.type} ${passenger.paxId}`
                );

                return false;
            }

            /*
             * Passenger type matches
             */
            console.log(
                `Seat ${seatName} IS allowed for ${passenger.type} ${passenger.paxId}`
            );

            return true;
        });

        /*
         * -----------------------------------------
         * NO COMPATIBLE SEAT FOUND
         * -----------------------------------------
         */

        if (!recommendation) {
            console.log(
                `No compatible recommendation for ${passenger.type} ${passenger.paxId}`
            );

            missingPassengers.push(passenger);

            return;
        }

        /*
         * -----------------------------------------
         * COMPATIBLE SEAT FOUND
         * -----------------------------------------
         */

        const seatName = recommendation?.SSR_TypeName;

        /*
         * Mark this seat as used
         */
        usedSeats.add(seatName);

        /*
         * Save passenger-specific recommendation
         */
        assignedSeats.push({
            ...recommendation,

            paxId: passenger.paxId,

            paxType: passenger.paxType,

            passengerType: passenger.type,

            isRecommended: true,
        });

        console.log(
            `Assigned ${seatName} to ${passenger.type} ${passenger.paxId}`
        );
    });

    /*
     * -----------------------------------------
     * LOG RESULTS
     * -----------------------------------------
     */

    console.log(
        "Successfully assigned recommended seats:",
        assignedSeats
    );

    console.log(
        "Passengers without compatible seats:",
        missingPassengers
    );

    /*
     * -----------------------------------------
     * SAVE SUCCESSFULLY ASSIGNED SEATS
     * -----------------------------------------
     */

    setAssignedRecommendedSeats(assignedSeats);

    /*
     * -----------------------------------------
     * CHECK FOR MISSING PASSENGERS
     * -----------------------------------------
     */
    console.log(missingPassengers, 'missingPassengers');

    if (missingPassengers.length > 0) {
        const missingPassengerText =
            missingPassengers
                .map(
                    (passenger) =>
                        `${passenger.type} - ${passenger.name}`
                )
                .join(", ");

        setSeatRecommendationError(
            `We couldn't find a suitable recommended seat for ${missingPassengerText}. Please choose the seat manually.`
        );
    } else {
        /*
         * Everyone got a compatible seat
         */
        setSeatRecommendationError("");
    }

    /*
     * -----------------------------------------
     * OPEN RECOMMENDATION MODAL
     * -----------------------------------------
     */

    setShowSeatRecommendationModal(true);
  }, [
      recommendedSeats,
      adultCount,
      childCount,
      infantCount,
      adultForms,
      childForms,
      infantForms
  ]);

  useEffect(() => {
    /*
     * No seat map
     */
    if (
        !Array.isArray(seatMap) ||
        seatMap.length === 0
    ) {
        return;
    }

    /*
     * No adults or children
     */
    if (
        Number(adultCount || 0) === 0 &&
        Number(childCount || 0) === 0
    ) {
        return;
    }

    /*
     * No recommended seats
     */
    if (
        !recommendedSeats ||
        recommendedSeats.length === 0
    ) {
        return;
    }

    console.log(
        "Seat map updated. Generating passenger recommendations..."
    );

    /*
     * Now seatMap is updated,
     * so generate recommendations.
     */
    generatePassengerRecommendations();
  }, [
      seatMap,
      adultCount,
      childCount,
      recommendedSeats,
      generatePassengerRecommendations
  ]);  


  const totalPassengers =
    Number(adultCount || 0) +
    Number(childCount || 0) +
    Number(infantCount || 0);

  const hasSeatMap = Array.isArray(seatMap)
    ? seatMap.length > 0
    : seatMap && typeof seatMap === "object"
      ? Object.keys(seatMap).length > 0
      : false;

  useEffect(() => {
    if (!hasSeatMap) {
      setActiveSeatMealTab("meals");
    } else {
      setActiveSeatMealTab("seats");
    }
  }, [hasSeatMap]);

  const travelDate = repriceFlight?.TravelDate
    ? new Date(repriceFlight.TravelDate)
    : null;

  const formattedDate =
    travelDate?.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    }) || "";

  const segments = repriceFlight?.Segments || [];
  const lastSegment = segments[segments.length - 1];


  const formatPenalty = (item) => {
    const value = Number(item?.totalValue ?? 0);

    if (!Number.isFinite(value)) {
      return "₹ 0";
    }

    if (Number(item?.ValueType) === 1) {
      return `${Number(item.Value)}%`;
    }

    return `₹ ${Math.round(value).toLocaleString("en-IN")}`;
  };

  const formatDate = (date) =>
    date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });

  const formatTime = (date) =>
    date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  const getBoundaryDate = (item) => {
    const [datePart, timePart] = segment.Departure_DateTime.split(" ");

    const [month, day, year] = datePart.split("/");

    const departure = new Date(`${year}-${month}-${day}T${timePart}`);

    const d = new Date(departure);

    if (item.DurationTypeTo === 0) {
      d.setHours(d.getHours() - item.DurationTo);
    } else {
      d.setDate(d.getDate() - item.DurationTo);
    }

    return d;
  };


  const calculateInsuranceDuration = (segments) => {
    if (!segments || segments.length === 0) return 0;

    const firstSegment = segments[0];
    const lastSegment = segments[segments.length - 1];

    const departure = parseDate(
      firstSegment?.Departure_DateTime
    );

    const arrival = parseDate(
      lastSegment?.Arrival_DateTime
    );

    if (!departure || !arrival) return 0;

    const diff = arrival.getTime() - departure.getTime();

    if (diff < 0) return 0;

    // Convert milliseconds into days
    return Math.max(1, Math.ceil(diff / 86400000));
  };

  const fetchAsegoPlans = async () => {
    try {
      setInsuranceError("");
      setInsuranceLoading(true);

      const allAges = [
        ...insuranceAges.adults,
        ...insuranceAges.children,
        ...insuranceAges.infants,
      ];

      if (
        allAges.length === 0 ||
        allAges.some(
          (age) =>
            age === "" ||
            !Number.isInteger(Number(age)) ||
            Number(age) < 0 ||
            Number(age) > 120
        )
      ) {
        setInsuranceError("Please enter valid age for all travellers.");
        return;
      }

      if (!domesticCategoryId) {
        setInsuranceError("Domestic category not found.");
        return;
      }

      // Use all journey segments, not just one connecting flight.
      const duration = calculateInsuranceDuration(
        flight?.Segments
      );

      if (!duration) {
        setInsuranceError("Unable to calculate journey duration.");
        return;
      }

      const payload = {
        duration: [duration],
        age: allAges.map(Number),
        category: domesticCategoryId,
        tripTypeId:  tripTypeId,
      };

      console.log("ASEGO Payload:", payload);

      const response = await http.post(
        "/asego/plans",
        payload
      );

      console.log("ASEGO Response:", response.data);

      // const plans = Array.isArray(response.data.data)
      //   ? response.data.data
      //   : [];

      // setInsurancePlans(plans);
      // setSelectedInsurancePlan(null);
      // setShowInsurancePlans(true);

      // if (!plans.length) {
      //   setInsuranceError("No insurance plans available.");
      // }

      const insurers =
        response.data?.data?.data ??
        response.data?.data ??
        [];

      const formattedPlans = insurers.flatMap(insurer =>
        (insurer.plans || []).map(plan => ({
          ...plan,
          insurerName: insurer.insurerName,
          insurerLogoPath: insurer.insurerLogoPath,
          termsAndConditions: insurer.termsAndConditions,
        }))
      );

      setInsurancePlans(formattedPlans);
      setSelectedInsurancePlan(null);
      setShowInsurancePlans(true);

      if (formattedPlans.length === 0) {
        setInsuranceError("No insurance plans available.");
      }

    } catch (error) {
      console.error(
        "ASEGO Error:",
        error.response?.data || error.message
      );

      setInsuranceError(
        error.response?.data?.message ||
        "Unable to fetch insurance plans."
      );
    } finally {
      setInsuranceLoading(false);
    }
  };

  const stops = Math.max(0, segments.length - 1);
  const departureDate = parseDate(segment?.Departure_DateTime);
  const arrivalDate = parseDate(segment?.Arrival_DateTime);
  const totalMinutes = Math.floor((arrivalDate - departureDate) / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const totalDuration = `${hours}h ${minutes}m`;

  const baggageTypes = ["ADDITIONALBAGGAGE", "BAGGAGE"];

  const baggageList =
    ssrData?.[0]?.SSRDetails?.filter(
      (item) => baggageTypes.includes(item.SSR_TypeName),
    ) || [];


  const hasMeal = Array.isArray(mealsList) && mealsList.length > 0;

  const hasSeat = Array.isArray(seatMap) && seatMap.length > 0;


  const handleSelectSSR = (bag) => {
    if (!selectedPassenger) {
      return;
    }

    const passengerKey = selectedPassenger.key;
    const baggageKey = bag.SSR_Key;

    setSelectedSSR((prev) => ({
      ...prev,
      [passengerKey]: {
        ...(prev[passengerKey] || {}),
        [baggageKey]: {
          ...bag,
          quantity: 1,
        },
      },
    }));
    console.log(setSelectedSSR, 'setSelectedSSRsetSelectedSSR');
  };

  const handleIncreaseSSR = (bag) => {
    if (!selectedPassenger) {
      return;
    }

    const passengerKey = selectedPassenger.key;
    const baggageKey = bag.SSR_Key;

    setSelectedSSR((prev) => {
      const current = prev[passengerKey]?.[baggageKey];

      if (!current) {
        return prev;
      }

      return {
        ...prev,
        [passengerKey]: {
          ...prev[passengerKey],
          [baggageKey]: {
            ...current,
            quantity: (current.quantity || 1) + 1,
          },
        },
      };
    });
  };

  const handleRemoveSSR = (bag) => {
    if (!selectedPassenger) {
      return;
    }

    const passengerKey = selectedPassenger.key;
    const baggageKey = bag.SSR_Key;

    setSelectedSSR((prev) => {
      const current = prev[passengerKey]?.[baggageKey];

      if (!current) {
        return prev;
      }

      // Reduce quantity
      if ((current.quantity || 1) > 1) {
        return {
          ...prev,
          [passengerKey]: {
            ...prev[passengerKey],
            [baggageKey]: {
              ...current,
              quantity: current.quantity - 1,
            },
          },
        };
      }

      // Remove baggage completely
      const updatedPassenger = {
        ...prev[passengerKey],
      };

      delete updatedPassenger[baggageKey];

      const updated = {
        ...prev,
        [passengerKey]: updatedPassenger,
      };

      // Remove passenger if no baggage remains
      if (Object.keys(updatedPassenger).length === 0) {
        delete updated[passengerKey];
      }

      return updated;
    });
  };

  const adultFare = allfareDetails.find((item) => item.PAX_Type === 0);

  const childFare = allfareDetails.find((item) => item.PAX_Type === 1);

  const infantFare = allfareDetails.find((item) => item.PAX_Type === 2);


  // Base fare
  const baseFare = allfareDetails.reduce(
    (total, item) => total + Number(item.Basic_Amount || 0),
    0,
  );

  // Taxes
  // eslint-disable-next-line
  const taxesAndSurcharges = allfareDetails.reduce(
    (total, item) => total + Number(item.AirportTax_Amount || 0),
    0,
  );

  const adultBaseFare = Number(adultFare?.Basic_Amount || 0);
  const childBaseFare = Number(childFare?.Basic_Amount || 0);
  const infantBaseFare = Number(infantFare?.Basic_Amount || 0);

  const adultTaxAmount = Number(adultFare?.AirportTax_Amount || 0);
  const childTaxAmount = Number(childFare?.AirportTax_Amount || 0);
  const infantTaxAmount = Number(infantFare?.AirportTax_Amount || 0);

  const adultTotal = adultBaseFare * adultCount;
  const childTotal = childBaseFare * childCount;
  const infantTotal = infantBaseFare * infantCount;

  const totalBaseFare = adultTotal + childTotal + infantTotal;

  const adultTaxTotal = adultTaxAmount * adultCount;
  const childTaxTotal = childTaxAmount * childCount;
  const infantTaxTotal = infantTaxAmount * infantCount;

  const taxesAndSurchargesTotal = adultTaxTotal + childTaxTotal + infantTaxTotal;

  // Total
  // eslint-disable-next-line
  const totalAmount = allfareDetails.reduce(
    (total, item) => total + Number(item.Total_Amount || 0),
    0,
  );

  const handleMealRemove = (passengerIndex) => {
    setSelectedMeals((prev) => {
      const next = { ...prev };

      delete next[passengerIndex];

      const rearranged = {};

      Object.values(next).forEach((meal, index) => {
        rearranged[index] = meal;
      });

      return rearranged;
    });
  };

  const selectedMealCount = Object.keys(selectedMeals).length;

  const getMealName = (meal) => {
    return (
      meal?.SSR_TypeDesc ||
      meal?.SSR_TypeName ||
      meal?.SSR_Name ||
      meal?.Meal_Name ||
      meal?.MealName ||
      meal?.Description ||
      meal?.SSR_Code ||
      "Meal"
    );
  };

  const getMealPrice = (meal) => {
    return Number(
      meal?.Total_Amount ??
        meal?.Amount ??
        meal?.Price ??
        meal?.SSR_Amount ??
        meal?.SSR_Price ??
        meal?.Fare ??
        0,
    );
  };

  const getMealType = (meal) => {
    const text = `
      ${meal?.SSR_TypeName || ""}
      ${meal?.SSR_TypeDesc || ""}
      ${meal?.SSR_Name || ""}
      ${meal?.Meal_Name || ""}
      ${meal?.MealName || ""}
      ${meal?.Description || ""}
      ${meal?.SSR_Code || ""}
    `.toLowerCase();

    if (
      text.includes("non veg") ||
      text.includes("non-veg") ||
      text.includes("nonveg")
    ) {
      return "nonveg";
    }

    if (text.includes("veg") || text.includes("vegetarian")) {
      return "veg";
    }

    return "other";
  };

  const totalMealPrice = Object.values(selectedMeals).reduce((total, meal) => {
    return total + getMealPrice(meal);
  }, 0);

  const baggagePassengers = [
    ...Array.from({ length: Number(adultCount || 0) }, (_, index) => {
      const passenger = adultForms[index];

      return {
        key: `Adult-${index}`,
        paxType: 0,
        label: `Adult ${index + 1}`,
        name:
          `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim() ||
          `Adult ${index + 1}`,
      };
    }),

    ...Array.from({ length: Number(childCount || 0) }, (_, index) => {
      const passenger = childForms[index];

      return {
        key: `Child-${index}`,
        paxType: 1,
        label: `Child ${index + 1}`,
        name:
          `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim() ||
          `Child ${index + 1}`,
      };
    }),

    ...Array.from({ length: Number(infantCount || 0) }, (_, index) => {
      const passenger = infantForms[index];

      return {
        key: `Infant-${index}`,
        paxType: 2,
        label: `Infant ${index + 1}`,
        name:
          `${passenger?.firstName || ""} ${passenger?.lastName || ""}`.trim() ||
          `Infant ${index + 1}`,
      };
    }),
  ];

  const handleSeatMealContinue = () => {
    // =====================================================
    // SEATS
    // =====================================================
    if (activeSeatMealTab === "seats") {
        // Seat validation
        if (!isSeatSelectionComplete) {
            return;
        }

        if (hasMeal) {
            // Seats → Meals
            setActiveSeatMealTab("meals");
        } else if (hasExtraAddOn) {
            // Seats → Extra Add-ons
            setActiveSeatMealTab("extraAddOns");
        } else {
            // No meals / no extra add-ons → Booking
            setShowSeatMealSection(true);
            setCurrent(2);
            // setFlightBookingModal(true);
        }
    }

    // =====================================================
    // MEALS
    // =====================================================
    if (activeSeatMealTab === "meals") {
        if (hasExtraAddOn) {
            // Meals → Extra Add-ons
            setActiveSeatMealTab("extraAddOns");
        } else {
            // No extra add-ons → Booking
            setShowSeatMealSection(true);
            setCurrent(2);
            // setFlightBookingModal(true);
        }
    }

    // =====================================================
    // EXTRA ADD-ONS
    // =====================================================
    if (activeSeatMealTab === "extraAddOns") {
        // Extra Add-ons → Booking
        setShowSeatMealSection(true);
        // setFlightBookingModal(true);
    }
  };


  const getExtraAddOnPrice = (addOn) => {
    return Number(
      addOn?.Total_Amount ??
        addOn?.Amount ??
        addOn?.Price ??
        0
    );
  };

  const extraAddOnCharges = selectedExtraAddOns.reduce(
    (total, addOn) => total + getExtraAddOnPrice(addOn),
    0
  );

  const handleExtraAddOnSelect = (addOn) => {
    if (!addOn?.SSR_Key) {
        return;
    }

    setSelectedExtraAddOns((prev) => {
        const alreadySelected = prev.some(
            (item) => item?.SSR_Key === addOn?.SSR_Key
        );

        if (alreadySelected) {
            // Remove if clicked again
            return prev.filter(
                (item) => item?.SSR_Key !== addOn?.SSR_Key
            );
        }

        // Add
        return [...prev, addOn];
    });
  };

  const handleExtraAddOnSkip = () => {
    // Skip extra add-ons → Booking
    setShowSeatMealSection(true);
    // setFlightBookingModal(true);
  };

  const formatDepartureDateTime = (dateTime) => {
    if (!dateTime) return "";

    const date = new Date(dateTime);

    if (isNaN(date.getTime())) return "";

    const day = String(date.getDate()).padStart(2, "0");

    const month = date.toLocaleString("en-US", {
      month: "short",
    });

    const year = date.getFullYear();

    const time = date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return `${day} ${month} ${year} • ${time}`;
  };

  const selectedSeatList = selectedSeats || [];
  const selectedSeatCount = selectedSeatList?.length || 0;

  const bookingPassengers = [
    ...(adultForms || []).map((passenger, index) => ({
      ...passenger,
      passengerType: "Adult",
      passengerIndex: index,
    })),

    ...(childForms || []).map((passenger, index) => ({
      ...passenger,
      passengerType: "Child",
      passengerIndex: adultForms?.length + index,
    })),

    ...(infantForms || []).map((passenger, index) => ({
      ...passenger,
      passengerType: "Infant",
      passengerIndex:
        (adultForms?.length || 0) +
        (childForms?.length || 0) +
        index,
    })),
  ];

  const passengerList = bookingPassengers || [];

  const seatCharges = selectedSeatList.reduce(
    (total, seat) =>
      total +
      Number(
        seat?.Total_Amount ??
        seat?.TotalAmount ??
        seat?.Amount ??
        seat?.Price ??
        seat?.amount ??
        0
      ),
    0
  );

  

  useEffect(() => {
    if (activeSeatMealTab === "meals" && passengerList?.length > 0) {
        setActiveMealPassenger(0);
    }
  }, [activeSeatMealTab, passengerList?.length]);

  const handleMealSelect = (meal) => {
      if (activeMealPassenger === null || !meal) {
          return;
      }

      const passenger = passengerList?.[activeMealPassenger];

      setSelectedMeals((prev) => ({
          ...prev,
          [activeMealPassenger]: {
              ...meal,
              passengerIndex: activeMealPassenger,
              paxId: passenger?.Pax_Id || passenger?.paxId || activeMealPassenger + 1,
          },
      }));

      // Automatically move to the next passenger
      const nextPassenger = activeMealPassenger + 1;

      if (nextPassenger < passengerList.length) {
          setActiveMealPassenger(nextPassenger);
      }
  };


  const selectedMealList = Array.isArray(selectedMeals)
    ? selectedMeals
    : selectedMeals
      ? Object.values(selectedMeals)
      : [];

  const mealCharges = selectedMealList.reduce(
    (total, meal) => {
      // Ignore invalid/null values
      if (!meal || typeof meal !== "object") {
        return total;
      }

      return (
        total +
        Number(
          meal?.Total_Amount ??
          meal?.TotalAmount ??
          meal?.Amount ??
          meal?.Price ??
          0
        )
      );
    },
    0
  );


  const extraAddOnTypes = ["ADDITIONALBAGGAGE", "BAGGAGE", "SEAT", "COMPLIMENTORY_MEALS", "MEALS"];

  const extraAddOnList =
    ssrData?.[0]?.SSRDetails?.filter(
      (item) => !extraAddOnTypes.includes(item.SSR_TypeName),
    ) || [];

  const hasExtraAddOn = extraAddOnList.length > 0;

  const hasSeatOrMeal = hasSeat || hasMeal || hasExtraAddOn;

  console.log(extraAddOnList, 'extraAddOnList'); 

  const extraBaggageCharges = Object.values(selectedSSR || {}).reduce(
    (total, passengerSSR) => {
      const ssrItems = Object.values(passengerSSR || {});
      return (
        total +
        ssrItems.reduce((passengerTotal, ssr) => {
          // Only calculate baggage
          if (ssr?.SSR_TypeName !== "BAGGAGE") {
            return passengerTotal;
          }
          const price = Number(ssr?.Total_Amount || 0);
          const quantity = Number(ssr?.quantity || 1);
          return passengerTotal + price * quantity;
        }, 0)
      );
    },
    0
  );

  // ============================================================
  // FARE
  // ============================================================

 console.log(allfareDetails, 'allfareDetailsallfareDetails');

  let baseFareTotal = 0;
  let taxAmount = 0;
  let otherCharges = 0;

  const passengerCounts = {
    0: Number(adultCount || 0),  // Adult
    1: Number(childCount || 0),  // Child
    2: Number(infantCount || 0), // Infant
  };

  allfareDetails.forEach((fare) => {
    const paxCount = passengerCounts[fare?.PAX_Type] || 0;

    const basicAmount = Number(
      fare?.Basic_Amount ??
      fare?.BasicAmount ??
      fare?.BaseFare ??
      fare?.Base_Fare ??
      0
    );

    const tax = Number(
      fare?.AirportTax_Amount ??
      fare?.TaxAmount ??
      fare?.Taxes ??
      0
    );

    const other = Number(
      fare?.Other_Charges ??
      fare?.OtherCharges ??
      0
    );

    baseFareTotal += basicAmount * paxCount;
    taxAmount += tax * paxCount;
    otherCharges += other * paxCount;
  });
// eslint-disable-next-line
const totalFare = baseFareTotal + taxAmount + otherCharges;

  console.log(baseFareTotal, 'baseFareTotalbaseFareTotal');

  // ============================================================
  // DISCOUNT
  // ============================================================

  // const discountAmount = Number(
  //   appliedDiscount ??
  //   discountAmountValue ??
  //   0
  // );

  // ============================================================
  // TOTAL
  // ============================================================

//  const baseFareTotal = adultTotal + childTotal + infantTotal;
  const totallAmountt =
    baseFareTotal +
    taxAmount +
    otherCharges +
    seatCharges +
    mealCharges + extraAddOnCharges + Number(extraBaggageCharges || 0);
    // discountAmount;

  // ============================================================
  // CURRENCY
  // ============================================================

  const currency =
    fareDetail?.Currency_Code ||
    fareDetail?.CurrencyCode ||
    "INR";


  const formatAmount = (amount) => {
    return `${currency} ${Number(amount || 0).toLocaleString("en-IN")}`;
  };

  useEffect(() => {
    const fetchCouponCode = async () => {
      try {
        setLoading(true);
        const response = await http.get("/fetch-coupon-code");
        setCouponCode(response.data?.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchCouponCode();
  }, []);

  console.log(couponCode, 'couponCode');
  const handleSelectedModal = (code) => {
    setCouponError("");

    const coupon = couponCode.find(
      (item) =>
        item.code?.toUpperCase() === code?.toUpperCase()
    );

    if (!coupon) {
      setCouponError("Invalid coupon code.");
      return;
    }

    // Check minimum order amount
    const minimumAmount = Number(coupon.min_order_amount || 0);

    if (totallAmountt < minimumAmount) {
      setCouponError(
        `Minimum booking amount of ₹${minimumAmount.toLocaleString(
          "en-IN"
        )} is required for this coupon.`
      );

      setSelectedCoupon(null);
      return;
    }

    setSelectedCoupon(coupon);
    setCouponInput(coupon.code);
  };

  const handleApplyCoupon = () => {
    setCouponError("");

    const enteredCode = couponInput?.trim().toUpperCase();

    if (!enteredCode) {
      setCouponError("Please enter a coupon code.");
      return;
    }

    const coupon = couponCode.find(
      (item) =>
        item.code?.toUpperCase() === enteredCode
    );

    if (!coupon) {
      setSelectedCoupon(null);
      setCouponError("Invalid coupon code.");
      return;
    }

    const minimumAmount = Number(coupon.min_order_amount || 0);

    if (totallAmountt < minimumAmount) {
      setSelectedCoupon(null);

      setCouponError(
        `Minimum booking amount of ₹${minimumAmount.toLocaleString(
          "en-IN"
        )} is required for this coupon.`
      );

      return;
    }

    setSelectedCoupon(coupon);
    setCouponInput(coupon.code);
  };

  const handleRemoveCoupon = () => {
    setSelectedCoupon(null);
    setCouponInput("");
    setCouponError("");
  };

  const couponDiscount = selectedCoupon
    ? Math.min(
        totallAmountt,
        selectedCoupon.type === "fixed"
          ? Number(selectedCoupon.value || 0)
          : (totallAmountt * Number(selectedCoupon.value || 0)) / 100
      )
    : 0;

  const finalAmount = Math.max(
    0,
    totallAmountt - couponDiscount
  );

  console.log(totallAmountt, 'totallAmountt');
  console.log(finalAmount, 'finalAmount');

  // eslint-disable-next-line
  const handleProceedToPayment = () => {
    // setFlightBookingModal(false);

    const paymentData = {
      search_key,
      flight,
      segment,
      repriceFlight,
      bookingPassengers,
      selectedSeatList: Array.isArray(selectedSeatList)
        ? selectedSeatList
        : [],
      selectedMealList: Array.isArray(selectedMealList)
        ? selectedMealList
        : [],
      selectedSSR: Array.isArray(selectedSSR)
        ? selectedSSR
        : [],
      baseFare,
      taxAmount,
      seatCharges,
      mealCharges,
      extraBaggageCharges,
      extraAddOnCharges,
      otherCharges,
      totallAmountt,
      finalAmount,
      selectedCoupon,
      couponDiscount,
      cabinClassName,
      adultFare,
    };

    sessionStorage.setItem(
      `flightPayment_${fareId}`,
      JSON.stringify(paymentData)
    );

    navigate(`/flight-payment/${fareId}`, {
      state: paymentData,
    });
  };

  const formatRupee = (amount) =>
    `₹ ${Number(amount || 0).toLocaleString("en-IN")}`;

  const formatPayTime = (dateTime) => {
    const date = parseDate(dateTime); // parseDate is already defined earlier in your component
    if (!date || Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const formatFlightDate = (dateTime) => {
    const date = parseDate(dateTime);
    if (!date || Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const adultsList = bookingPassengers.filter((p) => p?.passengerType === "Adult");
  const childrenList = bookingPassengers.filter((p) => p?.passengerType === "Child");
  const infantsList = bookingPassengers.filter((p) => p?.passengerType === "Infant");

  const getPaxFullName = (passenger) => {
    if (!passenger) return "-";
    const fullName = `${passenger?.title || ""} ${passenger?.firstName || ""} ${passenger?.lastName || ""}`;
    return fullName.replace(/\s+/g, " ").trim() || "-";
  };

  const getPassengerEmail = () =>
    billingDetails.billingEmail || bookingPassengers?.[0]?.email || "-";

  const getPassengerMobile = () => {
    const passenger = bookingPassengers?.[0];
    if (!passenger) return "-";
    return `${passenger?.countryCode || ""} ${passenger?.mobile || ""}`.trim();
  };

  /* ---------- Temp booking ---------- */

  const createTempBooking = async () => {
    const response = await http.post("/flight-temp-booking", createTempBookingPayload());
    return response?.data;
  };

  const getTempBookingReference = (response) =>
    response?.booking_reference ||
    response?.BookingId ||
    response?.booking_id ||
    response?.Booking_Reference ||
    response?.BookingReference ||
    response?.BookingRef ||
    response?.PNR ||
    response?.pnr ||
    response?.data?.Booking_Id ||
    response?.data?.BookingId ||
    response?.data?.Booking_Reference ||
    response?.data?.BookingReference ||
    "";

  /* ---------- Razorpay ---------- */

  const createPaymentOrder = async ({ amount, bookingReference }) => {
    const response = await http.post("/payment/create-order", {
      amount: Number(amount),
      bookingReference,
      paymentMethod,
    });
    return response?.data;
  };

  const loadRazorpay = () =>
    new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const createTicketingPayload = ({ bookingReference, paymentResponse }) => ({
    BookingReference: bookingReference,
    Search_Key: search_key || "",
    Flight_Key: getFlightKey(),
    PaymentId: paymentResponse?.razorpay_payment_id || "",
    OrderId: paymentResponse?.razorpay_order_id || "",
    PaymentSignature: paymentResponse?.razorpay_signature || "",
    PAX_Details: createPAXDetails(),
    BookingFlightDetails: [
      {
        Search_Key: search_key || "",
        Flight_Key: getFlightKey(),
        BookingSSRDetails: createBookingSSRDetails(),
      },
    ],
    Passenger_Mobile: bookingPassengers?.[0]?.mobile || "",
    Passenger_Email: bookingPassengers?.[0]?.email || "",
    Ticketing_Type: "1",
  });

  const createTicketingPayloadWithPayment = ({bookingReference, paymentResponse, paymentResponseData}) => ({
    User_id:  user?.id,
    BookingReference: bookingReference,
    Search_Key: search_key || "",
    Flight_Key: getFlightKey(),
    PaymentId: paymentResponse?.razorpay_payment_id || "",
    OrderId: paymentResponse?.razorpay_order_id || "",
    PaymentSignature: paymentResponse?.razorpay_signature || "",
    PAX_Details: createPAXDetails(),
    BookingFlightDetails: [
      {
        Search_Key: search_key || "",
        Flight_Key: getFlightKey(),
        BookingSSRDetails: createBookingSSRDetails(),
      },
    ],
    Passenger_Mobile: bookingPassengers?.[0]?.mobile || "",
    Passenger_Email: bookingPassengers?.[0]?.email || "",
    Ticketing_Type: "1",
    amount: paymentResponseData?.Amount,
    debitedAmount: paymentResponseData?.DebitedAmount,
    paymentId: paymentResponseData?.PaymentID,
  })

  /* One helper instead of 5 copy-pasted navigate() blocks */
  const goToPending = (bookingReference, extra = {}) => {
    navigate(`/flight-booking-pending/${bookingReference}`, {
      state: {
        bookingReference,
        bookingPassengers,
        flight,
        segment,
        repriceFlight,
        finalAmount,
        ...extra,
      },
    });
  };

  const handlePaymentSuccess = async ({ bookingReference, paymentResponse }) => {
    try {
      setPaymentLoading(true);

      // 1. Verify signature
      const verifyResponse = await http.post("/payment/verify", {
        razorpay_payment_id: paymentResponse?.razorpay_payment_id,
        razorpay_order_id: paymentResponse?.razorpay_order_id,
        razorpay_signature: paymentResponse?.razorpay_signature,
        bookingReference,
      });

      if (verifyResponse?.data?.success === false) {
        throw new Error("Payment verification failed");
      }

      // 2. Add payment to the booking
      const addPaymentResponse = await http.post(
        "/flight-add-payment",
        createTicketingPayload({ bookingReference, paymentResponse })
      );

      const paymentResponseData = addPaymentResponse?.data?.data || {};


      if (!addPaymentResponse?.data?.success) {
        const message =
          addPaymentResponse?.data?.message || "Payment could not be completed.";

        sessionStorage.setItem(
          "flightBookingConfirmation",
          JSON.stringify({
            bookingReference,
            paymentResponse,
            ticketResponse: null,
            bookingStatus: "payment_failed",
            bookingMessage: message,
          })
        );

        goToPending(bookingReference, {
          paymentResponse,
          ticketResponse: null,
          bookingStatus: "payment_failed",
          bookingMessage: message,
        });
        return;
      }

      // 3. Air ticketing
      const ticketResponse = await http.post(
        "/flight-ticketing",
        createTicketingPayloadWithPayment({ bookingReference, paymentResponse, paymentResponseData })
      );

      // console.log("FULL TICKETING RESPONSE:", ticketResponse?.data);
      // console.log("TICKETING DATA:", ticketResponse?.data?.data);

      const ticketData = ticketResponse?.data?.data || {};
      // const ticketData = ticketResponse?.data || {};
      const airlinePNRDetails = ticketData?.AirlinePNRDetails || [];
      const header = ticketData?.Response_Header || {};

      const errorCode = String(header?.Error_Code || "");
      const errorDesc = header?.Error_Desc || "Your booking is being processed.";
      const errorInnerException = header?.Error_InnerException || "";
      const statusId = header?.Status_Id || "";

      // 4. Work out the status
      let bookingStatus = "";
      if (errorCode === "0000" && airlinePNRDetails.length > 0) {
        bookingStatus = "confirmed";
      } else if (errorCode === "0046") {
        bookingStatus = "payment_pending";
      } else if (errorCode === "0009") {
        bookingStatus = "ticketing_failed";
      }

      sessionStorage.setItem(
        "flightBookingConfirmation",
        JSON.stringify({
          bookingReference,
          paymentResponse,
          ticketResponse: ticketResponse?.data?.data,
          bookingStatus,
          bookingMessage: errorDesc,
          airlinePNRDetails,
          errorCode,
          errorInnerException,
          statusId,
        })
      );

      const common = {
        paymentResponse,
        ticketResponse: ticketResponse?.data?.data,
        airlinePNRDetails,
        bookingStatus,
      };

      // 5. Redirect
      if (bookingStatus === "confirmed") {
        navigate("/thank-you", {
          state: {
            bookingReference,
            bookingPassengers,
            flight,
            segment,
            repriceFlight,
            finalAmount,
            ...common,
          },
        });
        return;
      }

      goToPending(bookingReference, {
        ...common,
        bookingMessage: errorDesc,
        errorCode,
        errorInnerException,
        statusId,
      });
    } catch (error) {
      console.error("Ticketing Error:", error);
      goToPending(bookingReference, {
        paymentResponse,
        bookingStatus: "error",
        bookingMessage:
          error?.response?.data?.message ||
          "We could not confirm your ticket at this moment.",
      });
    } finally {
      setPaymentLoading(false);
    }
  };

  const startPayment = async ({ amount, bookingReference }) => {
    const razorpayLoaded = await loadRazorpay();
    if (!razorpayLoaded) throw new Error("Unable to load payment gateway");

    const order = await createPaymentOrder({ amount, bookingReference });
    const razorpayOrderId = order?.order_id || order?.razorpay_order_id;
    if (!razorpayOrderId) throw new Error("Invalid payment order response");

    const options = {
      // TODO: move to .env  ->  process.env.REACT_APP_RAZORPAY_KEY
      key: "rzp_test_TSozd4D1q3j7ha",
      amount: order?.amount || Number(amount) * 100,
      currency: order?.currency || "INR",
      name: "Flight Booking",
      description: "Flight ticket booking",
      order_id: razorpayOrderId,
      prefill: {
        name: getPaxFullName(bookingPassengers?.[0]),
        email: getPassengerEmail(),
        contact: bookingPassengers?.[0]?.mobile || "",
      },
      notes: { bookingReference },
      theme: { color: "#0d6efd" },
      handler: async (paymentResponse) => {
        await handlePaymentSuccess({ bookingReference, paymentResponse });
      },
      modal: {
        ondismiss: () => setPaymentLoading(false),
      },
    };

    const razorpay = new window.Razorpay(options);
    razorpay.on("payment.failed", (response) => {
      console.error("PAYMENT FAILED:", response);
      setPaymentLoading(false);
      alert(response?.error?.description || "Payment failed");
    });
    razorpay.open();
  };

  const handleProceedToPay = async () => {
    if (paymentLoading) return;

    try {
      setPaymentLoading(true);

      if (!bookingPassengers || bookingPassengers.length === 0) {
        alert("Passenger details are missing");
        setPaymentLoading(false);
        return;
      }
      if (!search_key) {
        alert("Search key is missing");
        setPaymentLoading(false);
        return;
      }
      if (!getFlightKey()) {
        alert("Flight key is missing");
        setPaymentLoading(false);
        return;
      }

      const tempBookingResponse = await createTempBooking();
      const bookingReference = getTempBookingReference(tempBookingResponse);

      if (!bookingReference) {
        console.error("Temp booking response:", tempBookingResponse);
        throw new Error("Temp booking response does not contain booking reference.");
      }

      await startPayment({ amount: finalAmount, bookingReference });
    } catch (error) {
      console.error("PROCEED TO PAY ERROR:", error);
      alert(
        error?.response?.data?.message ||
        error?.message ||
        "Unable to proceed with payment"
      );
      setPaymentLoading(false);
    }
  };

  const paymentMethods = [
    {
      id: "upi",
      title: "UPI",
      icon: "/images/upi.png",
      desc: "Pay using UPI apps. Make online payments directly from bank",
    },
    {
      id: "card",
      title: "Credit/Debit/ATM Cards",
      icon: "/images/card.png",
      desc: "Use VISA, Mastercard, American Express etc.",
    },
    {
      id: "wallet",
      title: "Wallets",
      icon: "/images/wallet.png",
      desc: "Choose Mobikwik, Payzapp, PhonePe or Amazon",
    },
    {
      id: "netbanking",
      title: "Net Banking",
      icon: "/images/nb.png",
      desc: "All major banks are supported",
    },
  ];

  const paymentContent = {
    upi: ["UPI Payment", 'Click "Proceed to Pay". A temp booking is created first and then Razorpay checkout opens.'],
    card: ["Credit / Debit Card", "Your card details are securely collected by the payment gateway."],
    wallet: ["Wallet Payment", "Wallet payment is handled by the payment gateway."],
    netbanking: ["Net Banking", "Select Net Banking and continue to the payment gateway."],
  };

  const getFlightKey = () => {
    return (
      repriceFlight?.Flight_Key ||
      repriceFlight?.AirRepriceResponses?.[0]?.Flight_Key ||
      ""
    );
  };

  const getGender = (gender) => {
    if (
      gender === "Female" ||
      gender === "F" ||
      gender === 1 ||
      gender === "1"
    ) {
      return 1;
    }

    return 0;
  };

  const getPaxType = (passengerType) => {
    switch (passengerType) {
      case "Adult":
        return 0;

      case "Child":
        return 1;

      case "Infant":
        return 2;

      default:
        return 0;
    }
  };

  const createPAXDetails = () => {
    return bookingPassengers.map((passenger, index) => ({
      Pax_Id: index + 1,

      Pax_type: getPaxType(
        passenger?.passengerType
      ),

      Title:
        passenger?.title || "",

      First_Name:
        passenger?.firstName || "",

      Last_Name:
        passenger?.lastName || "",

      Gender:
        getGender(passenger?.gender),

      Age:
        passenger?.age
          ? Number(passenger.age)
          : null,

      DOB:
        // passenger?.dob || null,
        passenger?.dob
        ? (() => {
            const [year, month, day] = passenger.dob.split("-");
            return `${month}/${day}/${year}`;
          })()
        : null,

      Passport_Number:
        passenger?.passportNumber || null,

      Passport_Issuing_Country:
        passenger?.passportCountry || null,

      Passport_Expiry:
        passenger?.passportExpiry || null,

      Nationality:
        passenger?.nationality || null,

      Pancard_Number:
        passenger?.panCardNo || null,

      FrequentFlyerDetails:
        passenger?.showFF &&
        passenger?.ffNumber
          ? {
              Airline_Code:
                passenger?.airline || "",

              FrequentFlyerNumber:
                passenger?.ffNumber || "",
            }
          : null,
    }));
  };


  const createBookingSSRDetails = () => {
    const ssrDetails = [];

    if (Array.isArray(selectedSeatList)) {
      selectedSeatList.forEach((seat) => {
        ssrDetails.push({
          // Pax_Id: Number(seat?.passengerIndex) + 1,
          Pax_Id: Number(seat.paxId),
          SSR_Key: seat.ssrKey || "",
        });
      });
    }

    if (Array.isArray(selectedMealList)) {
      selectedMealList.forEach((meal) => {
        ssrDetails.push({
          // SSR_Type: "MEAL",

          // Pax_Id: Number(meal?.passengerIndex) + 1,
          Pax_Id: meal?.paxId,
          SSR_Key: meal.SSR_Key || "",
          // SSR_Code: meal?.SSR_Code || meal?.Meal_Code || meal?.code || "",

          // Amount: Number(
          //   meal?.Total_Amount || meal?.Amount || meal?.price || 0,
          // ),
        });
      });
    }

    Object.values(selectedSSR || {}).forEach((passengerSSR) => {
      Object.values(passengerSSR || {}).forEach((ssr) => {
        if (!ssr) return;

        ssrDetails.push({
          // SSR_Type: ssr?.SSR_TypeName || ssr?.SSR_Type || "",
          Pax_Id: Number(ssr?.passengerIndex ?? ssr?.Pax_Id ?? 0) + 1,
          SSR_Key: ssr.ssrKey || "",
          // SSR_Code: ssr?.SSR_Code || ssr?.code || "",
          // Amount: Number(ssr?.Total_Amount || ssr?.Amount || ssr?.price || 0),
        });
      });
    });

    // =====================================================
    // EXTRA ADD-ONS
    // =====================================================

    if (Array.isArray(selectedExtraAddOns)) {
        selectedExtraAddOns.forEach((addOn) => {
            if (!addOn?.SSR_Key) return;

            ssrDetails.push({
                Pax_Id: Number(
                    addOn?.paxId ??
                    addOn?.Pax_Id ??
                    1
                ),
                SSR_Key: addOn.SSR_Key || "",
            });
        });
    }


    return ssrDetails;
  };

  const createTempBookingPayload = () => {
    const firstPassenger =
      bookingPassengers?.[0] || {};

    const paxDetails = createPAXDetails();

    // if (paxDetails.length === 0) {
    //   throw new Error("PAX_Details is empty");
    // }

    const payload = {
      BillingCountry: billingDetails?.billingCountryCode || "",
      billingDistrict: billingDetails?.billingDistrict || "",
      billingCity: billingDetails?.billingCity || "",
      billingPincode: billingDetails?.billingPincode || "",
      billingAddress: billingDetails?.billingAddress || "",
      billingMobile: billingDetails?.billingMobile || "",
      billingEmail: billingDetails?.billingEmail || "",
      billingState: billingDetails?.billingState || "",

      Customer_Mobile:
        firstPassenger?.mobile || "",

      Passenger_Mobile:
        firstPassenger?.mobile || "",

      WhatsAPP_Mobile:
        null,

      Passenger_Email:
        firstPassenger?.email || "",

      PAX_Details: paxDetails,

      GST:
        false,

      GST_Number:
        "",

      GST_HolderName:
        "GST Holder Name",

      GST_Address:
        "GST Address",

      BookingFlightDetails: [
        {
          Search_Key:
            search_key || "",

          Flight_Key:
            getFlightKey(),

          BookingSSRDetails:
            createBookingSSRDetails(),
        },
      ],

      CostCenterId:
        0,

      ProjectId:
        0,

      BookingRemark:
        "Flight Booking",

      CorporateStatus:
        0,

      CorporatePaymentMode:
        0,

      MissedSavingReason:
        null,

      CorpTripType:
        null,

      CorpTripSubType:
        null,

      TripRequestId:
        null,

      BookingAlertIds:
        null,
    };

    return payload;
  };

  const handleHoldTicket = async () => {
    try {

      if (
        couponDiscount !== null &&
        couponDiscount !== undefined &&
        Number(couponDiscount) > 0
      ) {
        alert("Coupon code cannot be applied for Lock Price. Please remove the coupon code and try again.");
        return;
      }

      setLoading(true);

        if (!Array.isArray(bookingPassengers) || bookingPassengers.length === 0) {
          alert("Passenger details are missing. Please enter passenger details.");
          return;
        }
        // setFlightBookingModal(false);

        const payload = {
            ...createTempBookingPayload(),
            repriceFlight,
            user_id: user?.id,
            // amount: Number(finalAmount || 0),
            base_fare: Number(baseFareTotal || 0),
            tax_amount: Number(taxAmount || 0),
            // seat_charges: Number(seatCharges || 0),
            // meal_charges: Number(mealCharges || 0),
            // extra_baggage_charges: Number(extraBaggageCharges || 0),
            // extra_addon_charges: Number(extraAddOnCharges || 0),
            // other_charges: Number(otherCharges || 0),
            // coupon_discount: Number(couponDiscount || 0),
        };
        const response = await http.post(
          "/flight-temp-booking-lock-ticket",
          payload
        );

      const bookingReference =  response?.booking_reference ||
              response?.BookingId ||
              response?.booking_id ||
              response?.Booking_Reference ||
              response?.BookingReference ||
              response?.BookingRef ||
              response?.PNR ||
              response?.pnr ||
              response?.data?.Booking_Id ||
              response?.data?.BookingId ||
              response?.data?.Booking_Reference ||
              response?.data?.booking_reference ||
              response?.data?.BookingReference || "";

        if (!bookingReference) {
            throw new Error("Booking reference not found from Temp Booking response.");
        }

        const ticketingType = "0";

        const ticketingPayload = {
            BookingReference: bookingReference,
            Ticketing_Type: ticketingType,
            User_id: user?.id,
        };


        const ticketResponse = await http.post(
          "/flight-ticketing-lock-price",
          ticketingPayload,
        );

        if(ticketResponse?.data?.success === false){
          alert(ticketResponse?.data?.message);
        }

        if (ticketResponse?.data?.success === true) {
          // const holdTicketResponse = ticketResponse?.data?.data;

          sessionStorage.setItem(
            `heldBookingReference`,
            JSON.stringify(ticketResponse?.data?.data)
          );

          navigate(`/flight-locked-thankYou/${bookingReference}`, {
            state: {
              fareDetailsData,
            },
          });
          return;
        }

    } catch (error) {
      console.error("Hold ticket failed:", error);
      alert(
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong while holding the ticket."
      );
    } finally {
      setLoading(false);
    }
  };


  if (loading) return <Loader />;

  return (
    <>
      <style>
      {`
        .hjhjk .booking-fare-section > h6{
          background: linear-gradient(to right, 
          color-mix(in srgb, var(--main-golden) 70%, #fff 40%), #fff, 
          color-mix(in srgb, var(--main-yellow-color) 70%, #fff 80%));
        }

        .hjhjk h6{
          background: transparent;
          font-size: 14px;
        }

        .omhicnsdmf p {
          font-size: 14px;
        }
      `}</style>

      <div className="sdfsdf655 flight-details-wrapper">
        <div className="container">
          {/* ===== Step bar ===== */}
          <ol className="bs-bar">
            {steps.map((s, i) => {
              const state = i < current ? "done" : i === current ? "active" : "todo";
              const clickable = i < current; // only completed steps

              return (
                <li key={s.title} className={`bs-step ${state}`}>
                  <button
                    type="button"
                    className={`bs-item ${clickable ? "bs-clickable" : ""}`}
                    disabled={!clickable}
                    aria-current={state === "active" ? "step" : undefined}
                    onClick={() => {
                      if (!clickable) return;
                      setCurrent(i);
                    }}
                  >
                    <span className="bs-circle">{state === "done" ? <Check /> : <Dot />}</span>
                    <span className="bs-text">
                      <span className="bs-label">{s.label}</span>
                      <span className="bs-title">{s.title}</span>
                    </span>
                  </button>
                  {i < steps.length - 1 && <span className="bs-line" />}
                </li>
              );
            })}
          </ol>
            {/* ===== Step content ===== */}
          <div className="bs-body">
            {current === 0 && (
              <>
                <div className="fgerfer88 flight-wrppr">
                  <div className="row">
                    {/* Main Content - Left Column */}
                    <div className="col-lg-9">
                      <div className="sdfhgfrfrftr">
                        <div className="hotel-card">
                          <div className="card-box">
                            {/* HEADER */}
                            <div className="flight-header mb-3">
                              <div className="ciuajmcokzxc d-flex gap-2 align-items-center">
                                {/* <img
                                        src={`https://images.kiwi.com/airlines/64/${segment?.Airline_Code}.png`}
                                        className="airline-logo m-0"
                                        alt=""
                                        onError={(e) => {
                                          e.target.src = "./images/indigo.png";
                                        }}
                                      /> */}

                                <div>
                                  <h5 className="fw-bold mb-1 d-flex align-items-center gap-2">
                                    {segment?.Origin_City.replace(/\s*\(.*?\)/g, "")}

                                    <img
                                      src="/images/planesmallicon.png"
                                      width={25}
                                      alt=""
                                    />

                                    {lastSegment?.Destination_City.replace(
                                      /\s*\(.*?\)/g,
                                      "",
                                    )}
                                  </h5>

                                  <p className="uineiokee mb-0">
                                    <i className="bi me-2 bi-calendar3"></i>

                                    <span>{formattedDate} ·</span>

                                    <span>
                                      <span
                                        style={{ color: "var(--blue-primary-color)" }}
                                      >
                                        {" "}
                                        {stops === 0
                                          ? "Non Stop"
                                          : `${stops} Stop`}{" "}
                                        ·{" "}
                                      </span>
                                      {totalDuration}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <div className="diwehidmsad d-flex flex-column text-end gap-1">
                                <span className="badge bg-warning text-dark">
                                  <i className="bi bi-lightning-charge-fill"></i>{" "}
                                  {fare?.Refundable === true ? "Refundable" : "Non-Refundable"}
                                </span>

                                <button
                                  type="button"
                                  className="btn btn-link p-0"
                                  onClick={() => setFareRuleModal(true)}
                                >
                                  View Fare Rules{" "}
                                  <i className="fa-solid ms-1 fa-angle-right"></i>
                                </button>
                              </div>
                            </div>

                            {/* AIRLINE */}
                            <div className="flight-segments">
                              {segments?.map((segment, index) => {
                                const departure = new Date(
                                  parseDate(segment.Departure_DateTime),
                                );
                                const arrival = new Date(
                                  parseDate(segment.Arrival_DateTime),
                                );

                                const departureTime = departure.toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });

                                const arrivalTime = arrival.toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });

                                const totalMinutes = Math.floor(
                                  (arrival - departure) / (1000 * 60),
                                );

                                const hours = Math.floor(totalMinutes / 60);
                                const minutes = totalMinutes % 60;

                                const totalDuration = `${hours}h ${minutes}m`;

                                return (
                                  <div key={index}>
                                    <div className="flight-card mb-3 py-3 px-2">
                                      <div className="gfjh55 d-flex align-items-center gap-2 text-start mb-2">
                                        <img
                                          src={`https://images.kiwi.com/airlines/64/${segment.Airline_Code}.png`}
                                          width={45}
                                          alt=""
                                        />

                                        <div className="dihuewoirwerwer">
                                          <h6 className="mb-0">
                                            {segment.Airline_Name}
                                          </h6>

                                          <p className="odmlksjfmdf mb-0">
                                            {segment.Airline_Code}{" "}
                                            {segment.Flight_Number}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="icsnduhh row">
                                        <div className="time-wrapper d-flex justify-content-between gap-5">
                                          <div className="pt-1">
                                            <h5 className="mb-1">{departureTime}</h5>

                                            <div className="udnehnewr d-flex flex-column">
                                              <p className="fw-semibold mb-0 d-flex flex-column gap-1">
                                                <span>{segment.Origin_City}</span>
                                              </p>
                                              {segment.Origin_Terminal && (
                                                <small
                                                  style={{
                                                    fontWeight: 500,
                                                    color:
                                                      "var(--light-highlighted-text-color)",
                                                  }}
                                                >
                                                  Terminal{" "}
                                                  {segment.Origin_Terminal || "-"}
                                                </small>
                                              )}
                                            </div>
                                          </div>

                                          <div className="duration-wrapper flex-fill text-center">
                                            <small className="dyusbnbsdhfc ufsidnfijsdfsdf">
                                              <i className="bi bi-clock"></i>{" "}
                                              {totalDuration}
                                            </small>

                                            <div className="dinsjihfnsidhfsdf d-flex align-items-center justify-content-center position-relative my-3">
                                              <span className="flgt-drtn-circle d-block"></span>

                                              <span className="flgt-drtn-line d-block"></span>

                                              <span className="flgt-drtn-circle d-block"></span>

                                              <div className="dijsenifjsdf hide-ini position-absolute text-center">
                                                <i className="bi bi-airplane-engines d-block text-white"></i>
                                              </div>

                                              <div className="dijsenifjsdf show-ini position-absolute text-center">
                                                <i className="bi bi-airplane-engines d-block text-white"></i>
                                              </div>
                                            </div>

                                            <small className="dyusbnbsdhfc px-3 stop-info">
                                              {segment.Aircraft_Type}
                                            </small>
                                          </div>

                                          <div className="text-end pt-1">
                                            <h5 className="mb-1">{arrivalTime}</h5>

                                            <div className="udnehnewr d-flex flex-column">
                                              <p className="fw-semibold mb-0 d-flex flex-column gap-1">
                                                <span>{segment.Destination_City}</span>
                                              </p>
                                              {segment.Destination_Terminal && (
                                                <small
                                                  style={{
                                                    fontWeight: 500,
                                                    color:
                                                      "var(--light-highlighted-text-color)",
                                                  }}
                                                >
                                                  Terminal{" "}
                                                  {segment.Destination_Terminal || "-"}
                                                </small>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Layover */}

                                    {index < segments.length - 1 &&
                                      (() => {
                                        const currentArrival = new Date(
                                          parseDate(segment.Arrival_DateTime),
                                        );

                                        const nextDeparture = new Date(
                                          parseDate(
                                            segments[index + 1].Departure_DateTime,
                                          ),
                                        );

                                        const diff =
                                          (nextDeparture - currentArrival) / 1000 / 60;

                                        const hrs = Math.floor(diff / 60);

                                        const mins = diff % 60;

                                        return (
                                          <div className="d-flex align-items-center justify-content-between mb-3">
                                            <div className="dioweierewrwer d-flex align-items-center gap-3">
                                              <span className="uinjiojospaed position-relative">
                                                <i className="bi bi-clock-history"></i>
                                              </span>

                                              <h6 className="layover-box d-flex align-items-center gap-2 mb-0">
                                                <strong>
                                                  Layover: {segment.Destination_City}
                                                </strong>{" "}
                                                <i className="bi bi-dot"></i>{" "}
                                                <span>
                                                  {hrs}h {mins}m
                                                </span>
                                              </h6>
                                            </div>

                                            <small className="bfxgsdfzdfff">
                                              Change of aircraft
                                            </small>
                                          </div>
                                        );
                                      })()}
                                  </div>
                                );
                              })}
                            </div>
                            {/* NOTICE */}

                            {/* ==============================
                                        BAGGAGE SUMMARY
                                    ================================ */}

                            <div
                              className="baggage-summary px-3 py-2"
                              style={{
                                background: "#f5f5f5",
                                borderBottom: "1px solid #ddd",
                                position: "relative",
                              }}
                            >
                              <div className="d-flex justify-content-between align-items-center gap-4 flex-wrap">
                                {/* ================= CABIN BAGGAGE ================= */}

                                <div
                                  className="cdnjhfxhdgdfff d-flex align-items-center position-relative"
                                  style={{ cursor: "pointer" }}
                                >
                                  <span className="me-2" style={{ fontSize: "18px" }}>
                                    <i className="bi bi-suitcase-fill"></i>
                                  </span>

                                  <span className="inmokkojjeorr">
                                    <strong>Cabin Baggage:</strong>{" "}
                                    {adultFare?.Free_Baggage?.Hand_Baggage || "7 Kgs"} /
                                    Adult
                                  </span>

                                  <i
                                    className="fa-regular fa-circle-question ms-2"
                                    onClick={() => setShowCabinBaggage((prev) => !prev)}
                                  ></i>

                                  {/* CABIN BAGGAGE POPUP */}

                                  {showCabinBaggage && (
                                    <div className="baggage-info-popup">
                                      <div className="vdncbxvxv">
                                        <i className="bi bi-suitcase-fill"></i>
                                      </div>

                                      <div className="dnsjkhfisdf">
                                        <div className="dienrwerwer">
                                          {/* Adult */}

                                          <div className="fdgdvxcv">
                                            Adult
                                            <span>
                                              {adultFare?.Free_Baggage?.Hand_Baggage
                                                ? ` ${adultFare.Free_Baggage.Hand_Baggage} (1 piece only)`
                                                : "0 Kg"}{" "}
                                              / Adult
                                            </span>
                                          </div>

                                          {/* Child */}

                                          {childFare && (
                                            <div className="fdgdvxcv">
                                              Child
                                              <span>
                                                {childFare?.Free_Baggage?.Hand_Baggage
                                                  ? ` ${childFare.Free_Baggage.Hand_Baggage} (1 piece only)`
                                                  : "0 Kg"}{" "}
                                                / Child
                                              </span>
                                            </div>
                                          )}

                                          {/* Infant */}

                                          {infantFare && (
                                            <div className="fdgdvxcv">
                                              Infant
                                              <span>
                                                {infantFare?.Free_Baggage?.Hand_Baggage
                                                  ? ` ${infantFare.Free_Baggage.Hand_Baggage} (1 piece only)`
                                                  : "0 Kg"}{" "}
                                                / Infant
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* ================= CHECK-IN BAGGAGE ================= */}

                                <div
                                  className="cdnjhfxhdgdfff d-flex align-items-center position-relative"
                                  style={{ cursor: "pointer" }}
                                >
                                  <span className="me-2" style={{ fontSize: "18px" }}>
                                    <i className="bi bi-suitcase-fill"></i>
                                  </span>

                                  <span className="inmokkojjeorr">
                                    <strong>Check-In Baggage:</strong>{" "}
                                    {adultFare?.Free_Baggage?.Check_In_Baggage
                                      ? ` ${adultFare.Free_Baggage.Check_In_Baggage}`
                                      : "0 Kg"}{" "}
                                    / Adult
                                  </span>

                                  <i
                                    className="fa-regular fa-circle-question ms-2"
                                    onClick={() =>
                                      setShowCheckinBaggage((prev) => !prev)
                                    }
                                  ></i>

                                  {/* CHECK-IN BAGGAGE POPUP */}

                                  {showCheckinBaggage && (
                                    <div className="baggage-info-popup">
                                      <div className="vdncbxvxv">
                                        <i className="bi bi-suitcase-fill"></i>
                                      </div>

                                      <div className="dnsjkhfisdf">
                                        <div className="dienrwerwer">
                                          {/* Adult */}

                                          <div className="fdgdvxcv">
                                            Adult
                                            <span>
                                              {adultFare?.Free_Baggage?.Check_In_Baggage
                                                ? ` ${adultFare.Free_Baggage.Check_In_Baggage} (1 piece only)`
                                                : "0 Kg"}{" "}
                                              / Adult
                                            </span>
                                          </div>

                                          {/* Child */}

                                          {childFare && (
                                            <div className="fdgdvxcv">
                                              Child
                                              <span>
                                                {childFare?.Free_Baggage
                                                  ?.Check_In_Baggage
                                                  ? ` ${childFare.Free_Baggage.Check_In_Baggage} (1 piece only)`
                                                  : "0 Kg"}{" "}
                                                / Child
                                              </span>
                                            </div>
                                          )}

                                          {/* Infant */}

                                          {infantFare && (
                                            <div className="fdgdvxcv">
                                              Infant
                                              <span>
                                                {infantFare?.Free_Baggage
                                                  ?.Check_In_Baggage
                                                  ? ` ${infantFare.Free_Baggage.Check_In_Baggage} (1 piece only)`
                                                  : "0 Kg"}{" "}
                                                / Infant
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {baggageList.length > 0 ? (
                              <div className="notice p-3">
                                <div className="jianjdlkmjosdjif d-flex gap-3 align-items-center">
                                  <span className="rounded-pill text-center">
                                    <i className="bi bi-backpack3-fill"></i>
                                  </span>

                                  <span>
                                    <b>Got excess baggage?</b> <br /> Don't stress, buy
                                    extra check-in baggage allowance
                                  </span>
                                </div>

                                <button
                                  className="add-baggage-flight btn-tour px-3"
                                  // onClick={() => setAddBaggageModal((prev) => !prev)}
                                  onClick={() => {
                                    setAddBaggageModal(true);

                                    if (
                                      !selectedPassenger &&
                                      baggagePassengers.length > 0
                                    ) {
                                      setSelectedPassenger(baggagePassengers[0]);
                                    }
                                  }}
                                >
                                  ADD BAGGAGE{" "}
                                  <i className="fa-solid ms-1 fa-angle-right"></i>
                                </button>
                              </div>
                            ) : (
                              <div className="notice p-3">
                                <div className="jianjdlkmjosdjif d-flex gap-3 align-items-center">
                                  <span className="rounded-pill text-center">
                                    <i className="bi bi-backpack3-fill"></i>
                                  </span>

                                  <span>
                                    Sorry, extra check-in baggage allowance details are
                                    currently not available from the airline for{" "}
                                    {repriceFlight?.Origin} -{" "}
                                    {repriceFlight?.Destination}.
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* POLICY */}
                            <div className="policy-box">
                              <div className="d-flex justify-content-between align-items-center mb-2">
                                <strong>Cancellation & Date Change Policy</strong>

                                <button
                                  type="button"
                                  className="btn btn-link p-0 text-decoration-none"
                                  onClick={() => setFareRuleModal(true)}
                                >
                                  View Policy
                                </button>
                              </div>

                              <div className="mb-3 fw-semibold">
                                {flight?.Origin}-{flight?.Destination}
                              </div>

                              {/* Penalty */}

                              <div className="timeline penalty-row">
                                <div className="timeline-item first"></div>
                                {cancellationCharges.map((item, index) => (
                                  <div
                                    className="timeline-item"
                                    key={index}
                                    style={{ textAlign: "left" }}
                                  >
                                    <strong>{formatPenalty(item)}</strong>
                                  </div>
                                ))}
                              </div>

                              {/* Progress */}

                              <div className="progress-wrapper">
                                <div className="progress-line"></div>

                                {cancellationCharges.map((_, index) => (
                                  <div className="dot" key={index}></div>
                                ))}
                              </div>

                              {/* Dates */}

                              <div className="timeline mt-2">
                                <div className="timeline-item first">
                                  <strong>Now</strong>
                                </div>

                                {cancellationCharges.map((item, index) => {
                                  const dt = getBoundaryDate(item);

                                  return (
                                    <div
                                      className="timeline-item"
                                      style={{ textAlign: "right" }}
                                      key={index}
                                    >
                                      <strong>{formatDate(dt)}</strong>

                                      <br />

                                      <small style={{ fontWeight: 500 }}>
                                        {formatTime(dt)}
                                      </small>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Free Date Change Section */}
                        <div className="sdbfsdhfsd">
                          <div className="dsbfsd">
                            <h6 className="mb-3">
                              <b>Unsure of your travel plans?</b> Get full flexibility
                              with our special add-ons
                            </h6>
                          </div>

                          <div className="dfbsdfgsdf">
                            <div className="row">
                              <div className="col-lg-10">
                                <div className="fgsdfsdf align-items-center mb-2">
                                  <div className="dfsdf">
                                    <h6 className="mb-0">Free Date Change</h6>
                                  </div>

                                  <div className="fsdf rounded-pill px-2 py-1">
                                    Free Date Change Included
                                  </div>
                                </div>

                                <div className="dfsdfsdf">
                                  <p className="mb-0">
                                    <span className="fsdfdsf">
                                      Great! Save up to ₹ 3349{" "}
                                    </span>{" "}
                                    on date change charges up to 3 hours before
                                    departure. You just pay the fare difference!{" "}
                                    <span
                                      style={{ color: "var(--blue-primary-color)" }}
                                    >
                                      View T&C
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <div className="col-lg-2">
                                <div className="fsdfsdfsd fghdzgsd text-center">
                                  <img src="/images/hfggdf.png" alt="" />

                                  <div className="dfgbdfgdf">
                                    <h4 className="mb-0">₹ 391</h4>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Important Information */}
                        <div className="fgdfgdfg">
                          <div className="sdfgsdf">
                            <h5 className="mb-3">
                              <span className="me-3 text-center">
                                <i class="fa-solid fa-info"></i>
                              </span>
                              Important Information
                            </h5>
                          </div>

                          <div className={flightDetailsShowMoreToggle ? "ubnejhruiwer" : "bdfsdf855e"}>
                            {fareDetailsData?.status && (
                              <div className="dfgf555 bg-white py-3">
                                {/* <div className="sdfsdf text-center rounded-circle">
                                          <i className="bi bi-suitcase"></i>
                                        </div> */}

                                {fareDetailsData?.fareDetails?.FareRules?.map(
                                  (rule, ruleIndex) => (
                                    <div
                                      key={ruleIndex}
                                      className="dfxgbdczdcd position-relative px-3"
                                      dangerouslySetInnerHTML={{
                                        __html:
                                          rule.FareRuleDesc,
                                      }}
                                    />
                                  ),
                                )}
                                {/* <div className="dfxgbdczdcd position-relative px-3">
                                          <h6 className="mb-2">
                                            Check travel guidelines and baggage information
                                            below:
                                          </h6>
                                          <p className="mb-0">
                                            Carry no more than 1 check-in baggage and 1 hand
                                            baggage per passenger. If violated, airline may
                                            levy extra charges.
                                          </p>
                                        </div> */}
                              </div>
                            )}
                          </div>

                          <div className="oijnodijsdef text-end">
                            <p onClick={() => setFlightDetailsShowMoreToggle(prev => !prev)} className="mb-0">{flightDetailsShowMoreToggle ? "See less" : "...See more"}</p>
                          </div>
                        </div>

                        {/* Trip Secure */}
                        <div className="fgdfg584d">
                          <div className="trip-card sdfgsdf">
                            <h5 className="mb-3"><span className="me-3 text-center"><i className="fa-solid fa-shield-halved text-success"></i></span>Choose Your Trip Protection</h5>
                            
                            <p className="mb-3">
                              Protect your journey with Trip Secure. Select whether you want to add
                              travel insurance to your booking.
                            </p>
                            
                              {/* Radio Buttons */}
                              <div className="uidnweuyd mt-4 mb-3">

                                <div className="form-check">
                                  <input
                                    className="form-check-input"
                                    type="radio"
                                    name="trip"
                                    id="yes"
                                    checked={insuranceSelected}
                                    onChange={() => {
                                      setInsuranceSelected(true);
                                      setInsuranceError("");
                                    }}
                                  />

                                  <label className="form-check-label" htmlFor="yes">
                                    Yes, Secure my trip.
                                  </label>
                                </div>

                                <div className="form-check">
                                  <input
                                    className="form-check-input"
                                    type="radio"
                                    name="trip"
                                    id="no"
                                    checked={!insuranceSelected}
                                    onChange={() => {
                                      setInsuranceSelected(false);
                                      setSelectedInsurancePlan(null);
                                      setInsurancePlans([]);
                                      setShowInsurancePlans(false);
                                      setInsuranceError("");
                                    }}
                                  />

                                  <label className="form-check-label" htmlFor="no">
                                    No, I will book without trip secure.
                                  </label>
                                </div>

                              </div>

                              {/* Traveller Age Details */}
                              {insuranceSelected && (
                                <div className="asego-traveller-details mt-3">

                                  <h6>Traveller Age Details</h6>

                                  <p className="small-text">
                                    Enter the age of each traveller to get insurance plans.
                                  </p>

                                  {[
                                    { key: "adults", label: "Adult" },
                                    { key: "children", label: "Child" },
                                    { key: "infants", label: "Infant" },
                                  ].map((group) => (
                                    insuranceAges[group.key].length > 0 && (
                                      <div className="mb-3" key={group.key}>

                                        <h6>
                                          {group.label}s ({insuranceAges[group.key].length})
                                        </h6>

                                        <div className="d-flex flex-wrap gap-3">

                                          {insuranceAges[group.key].map((age, index) => (
                                            <div key={index} style={{ width: "110px" }}>

                                              <label className="small-text">
                                                {group.label} {index + 1}
                                              </label>

                                              <input
                                                type="number"
                                                min="0"
                                                max="120"
                                                className="form-control"
                                                placeholder="Age"
                                                value={age}
                                                onChange={(e) =>
                                                  handleInsuranceAgeChange(
                                                    group.key,
                                                    index,
                                                    e.target.value
                                                  )
                                                }
                                              />

                                            </div>
                                          ))}

                                        </div>
                                      </div>
                                    )
                                  ))}

                                  {insuranceError && (
                                    <p className="text-danger small">
                                      {insuranceError}
                                    </p>
                                  )}

                                  {!showInsurancePlans && (
                                    <button
                                      type="button"
                                      className="btn btn-tour"
                                      onClick={fetchAsegoPlans}
                                      disabled={insuranceLoading}
                                    >
                                      {insuranceLoading
                                        ? "Loading Plans..."
                                        : "Get Insurance Plans"}
                                    </button>
                                  )}
                                  
                                  {/* ASEGO Plans */}
                                  {showInsurancePlans && (
                                    <div className="asego-plans-container mt-4">

                                      <h6 className="mb-3">Available Insurance Plans</h6>

                                      {insurancePlans.map((plan, index) => {

                                        const totalPremium = (plan.agePremiums || []).reduce(
                                          (total, item) => total + Number(item.premium || 0),
                                          0
                                        );

                                        return (
                                          <div
                                            className={`asego-api-plan ${
                                              selectedInsurancePlan?.id ===
                                              plan.id
                                                ? "active"
                                                : ""
                                            }`}
                                            key={plan.id || index}
                                          >
                                            {/* Insurer */}
                                            <div className="asego-plan-header">
                                              <div>
                                                <small>
                                                  Insurance Provider
                                                </small>
                                                <h6>{plan.insurerName}</h6>
                                                <span>
                                                  {plan.displayName ||
                                                    plan.name}
                                                </span>
                                              </div>

                                              {plan.asegoRecomended && (
                                                <span className="asego-recommended">
                                                  Recommended
                                                </span>
                                              )}
                                            </div>

                                            {/* Price */}
                                            <div className="asego-plan-price">
                                              <div>
                                                <small>
                                                  Total Insurance Premium
                                                </small>
                                                <h4>
                                                  ₹ {totalPremium.toFixed(2)}
                                                </h4>
                                              </div>

                                              <div className="text-end">
                                                <small>Sum Insured</small>
                                                <h6>{plan.sumInsured}</h6>
                                              </div>
                                            </div>

                                            {/* Age wise premium */}
                                            <div className="asego-age-premium">
                                              <strong>
                                                Traveller Premium Details
                                              </strong>

                                              {(plan.agePremiums || []).map(
                                                (item, i) => (
                                                  <div
                                                    key={i}
                                                    className="d-flex justify-content-between mt-2"
                                                  >
                                                    <span>
                                                      Traveller {i + 1} (Age{" "}
                                                      {item.age})
                                                    </span>
                                                    <strong>
                                                      ₹{" "}
                                                      {Number(
                                                        item.premium,
                                                      ).toFixed(2)}
                                                    </strong>
                                                  </div>
                                                ),
                                              )}
                                            </div>

                                            {/* Coverages */}
                                            <div className="asego-coverage-section">
                                              <strong>
                                                Insurance Benefits
                                              </strong>

                                              <div className="asego-coverage-list d-flex align-items-center gap-2 mt-3">
                                                {(plan.coverages || [])
                                                  .slice(0, 3)
                                                  .map((coverage, i) => (
                                                    <div className="asego-coverage-item p-2" key={i}>
                                                      <i className="fa-solid fa-circle-check"></i>

                                                      <div className="idnsnffsfdsf">                    
                                                        <span>
                                                          ₹ {Number(coverage.maxAmount || 0).toLocaleString("en-IN")}
                                                        </span>

                                                        <p className="mb-0">{coverage.name}</p>
                                                      </div>                                                    
                                                    </div>
                                                  ))}

                                                <div
                                                  onClick={() =>
                                                    setInsuranceBenefitsModal(
                                                      (prev) => !prev,
                                                    )
                                                  }
                                                  className="asego-coverage-item dnlkdmsdfsdf p-2"
                                                >
                                                  <p className="d-flex align-items-center mb-0">
                                                    View All Benefits{" "}
                                                    <i className="fa-solid fa-arrow-right-long"></i>
                                                  </p>
                                                </div>
                                              </div>
                                            </div>

                                            {/* Select Plan */}
                                            <button
                                              type="button"
                                              className={`btn asego-select-btn ${
                                                selectedInsurancePlan?.id ===
                                                plan.id
                                                  ? "selected"
                                                  : ""
                                              }`}
                                              onClick={() =>
                                                setSelectedInsurancePlan(plan)
                                              }
                                            >
                                              {selectedInsurancePlan?.id ===
                                              plan.id
                                                ? "✓ Selected Plan"
                                                : "Select This Plan"}
                                            </button>

                                            {/* Terms */}
                                            {plan.termsAndConditions && (
                                              <p className="asego-terms">
                                                Terms and Conditions:{" "}
                                                {plan.termsAndConditions}
                                              </p>
                                            )}
                                          </div>
                                        );
                                      })}

                                    </div>
                                  )}

                                </div>
                              )}

                            {/* Footer */}
                            <p className="uidnehrer mb-0 small-text d-flex align-items-center">
                              <i className="bi me-2 bi-shield-exclamation"></i> Trip
                              Secure is non-refundable. By selecting it, you confirm all
                              travelers are Indian nationals.
                            </p>
                          </div>
                        </div>

                        {/* <div className="fndyff987er">
                          <div className="trip-card d-flex justify-content-between align-items-center">
                            <div className="d-flex gap-3 align-items-start">
                              <div className="sdfsdfdsf">
                                <img src="/images/unnamed.webp" alt="" />
                              </div>

                              <div>
                                <div className="fw-bold" style={{ fontSize: "18px" }}>
                                  Akasa Priority @ Just ₹ 875
                                </div>

                                <div className="text-muted small mb-2">
                                  Skip queues, get your bags first, and board early with
                                  Akasa Priority.
                                </div>

                                <div className="d-flex align-items-center gap-2 flex-wrap">
                                  <div className="d-flex align-items-center gap-1">
                                    <i className="bi sfgdgsfsfsf-icon bi-person-check-fill"></i>

                                    <span className="small">Priority Check-in</span>
                                  </div>

                                  <span>+</span>

                                  <div className="d-flex align-items-center gap-1">
                                    <i className="bi sfgdgsfsfsf-icon bi-suitcase-lg-fill"></i>

                                    <span className="small">Priority Bag Service</span>
                                  </div>

                                  <span>+</span>

                                  <div className="d-flex align-items-center gap-1">
                                    <i className="bi sfgdgsfsfsf-icon bi-airplane-engines-fill"></i>

                                    <span className="small">Priority Boarding</span>
                                  </div>

                                  <span>=</span>

                                  <strong>₹ 875</strong>
                                </div>
                              </div>
                            </div>

                            <button className="btn btn-outline-primary rounded-pill px-4">
                              +ADD
                            </button>
                          </div>
                        </div> */}

                        {/* {isBlockAllowed && (
                          <div className="fndyff987er">
                            <div className="trip-card d-flex justify-content-between align-items-center">
                              <div className="d-flex gap-3 align-items-start">
                                <div className="sdfsdfdsf">
                                  <img src="/images/fl_small_blue_plain_lock.png" alt="" />
                                </div>

                                <div className="mt-3">
                                  <div className="fw-bold" style={{ fontSize: "18px" }}>
                                    Still unsure about this trip? Lock this price!
                                  </div>
                                </div>
                              </div>

                              <button className="btn btn-outline-primary rounded-pill px-4"
                                onClick={() => {
                                  if (!isLoggedIn) {
                                    setLoginRegModal(true);
                                    return;
                                  }
                                  handleHoldTicket();
                                }}
                              >
                                Lock Now
                              </button>
                            </div>
                          </div>
                        )} */}

                        <div className="sdejvfhsikdjl text-end mt-3">
                          <button
                            type="button"
                            className="btn btn-tour px-4"
                            onClick={() => {
                              if (!isLoggedIn) {
                                setLoginRegModal(true);
                                return;
                              }
                              // handleContinue();
                              setCurrent(1);
                            }}
                          >
                            Continue
                            {/* Continue To Pay */}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Sidebar - Right Column */}
                    <div className="col-lg-3">
                      <div className="sticky-top">
                        {/* SUMMARY */}
                        <div className="fgdfgdf mb-3">
                          <div className="summary overflow-hidden p-0">
                            <h6 className="mb-0 px-3 py-2">
                              <i className="bi me-1 bi-wallet"></i> Fare Summary
                            </h6>

                            <div className="diewnjrjwer p-3 py-0">
                              <table className="table mb-0">
                                {/* Base Fare */}
                                <tr>
                                  <td>Base Fare</td>

                                  <td>₹ {totalBaseFare.toLocaleString("en-IN")}</td>
                                </tr>

                                 

                                {/* Adult */}
                                {adultFare && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Adult(s) ({adultCount} X ₹{" "}
                                      {Number(adultFare.Basic_Amount).toLocaleString(
                                        "en-IN",
                                      )}
                                      )
                                    </td>

                                    <td>
                                      ₹{" "}
                                      {Number(adultTotal).toLocaleString(
                                        "en-IN",
                                      )}
                                    </td>
                                  </tr>
                                )}

                                {/* Child */}
                                {childFare && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Children ({childCount} X ₹{" "}
                                      {Number(childFare.Basic_Amount).toLocaleString(
                                        "en-IN",
                                      )}
                                      )
                                    </td>

                                    <td>
                                      ₹{" "}
                                      {Number(childTotal).toLocaleString(
                                        "en-IN",
                                      )}
                                    </td>
                                  </tr>
                                )}

                                {/* Infant */}
                                {infantFare && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Infant ({infantCount} X ₹{" "}
                                      {Number(infantFare.Basic_Amount).toLocaleString(
                                        "en-IN",
                                      )}
                                      )
                                    </td>

                                    <td>
                                      ₹{" "}
                                      {Number(infantTotal).toLocaleString(
                                        "en-IN",
                                      )}
                                    </td>
                                  </tr>
                                )}

                                {/* Airport Taxes */}
                                <tr>
                                  <td
                                    className="asdfsdfsdf"
                                    style={{ borderBottom: 0 }}
                                  >
                                    Taxes and Surcharges
                                  </td>

                                  <td style={{ borderBottom: 0 }}>
                                    ₹ {taxesAndSurchargesTotal.toLocaleString("en-IN")}
                                  </td>
                                </tr>

                                {seatCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Seat Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {seatCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {mealCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Meal Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {mealCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {extraBaggageCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Extra Baggage
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {extraBaggageCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {extraAddOnCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Extra Add-ons
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {extraAddOnCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {otherCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Other Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {otherCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {/* ============================= */}
                                {/* COUPON DISCOUNT */}
                                {/* ============================= */}

                                {selectedCoupon && couponDiscount > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{
                                        color: "#198754",
                                        fontWeight: 500,
                                      }}
                                    >
                                      Coupon Discount
                                      <span className="ms-1">
                                        ({selectedCoupon.code})
                                      </span>
                                    </td>

                                    <td
                                      style={{
                                        color: "#198754",
                                        fontWeight: 500,
                                      }}
                                    >
                                      - ₹{" "}
                                      {couponDiscount.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}


                                {/* Divider */}
                                <tr>
                                  <td
                                    colSpan="2"
                                    className="py-0"
                                    style={{ borderBottom: 0 }}
                                  >
                                    <hr className="m-0 p-0" />
                                  </td>
                                </tr>

                                {/* Total */}
                                <tr className="ojdeopekwrer">
                                  <td style={{ fontWeight: 600 }}>Total Amount</td>

                                  <td style={{ fontWeight: 600 }}>
                                    ₹ {(
                                      finalAmount
                                    ).toLocaleString("en-IN")}

                                    {/* ₹ {(
                                              selectedCoupon
                                                ? finalAmount
                                                : totalAmount
                                            ).toLocaleString("en-IN")} */}
                                  </td>
                                </tr>
                              </table>
                            </div>
                          </div>
                        </div>
                        {/* COUPON */}
                        <div className="dfdff5585">
                          <div className="coupon-box">
                            {/* ============================= */}
                            {/* HEADER */}
                            {/* ============================= */}

                            <div className="hjhjk">
                              <h6 className="mb-0 px-3 py-2">
                                <i className="bi me-1 bi-tags"></i>
                                Coupon Codes
                              </h6>

                              <div className="bg-white udnjeweopelr px-3 mt-3">

                                {/* ============================= */}
                                {/* COUPON INPUT */}
                                {/* ============================= */}

                                <div className="deiwhrwerwer position-relative mb-3">
                                  <div className="position-relative">

                                    <input
                                      type="text"
                                      className="form-control"
                                      placeholder="Enter coupon code"
                                      value={couponInput}
                                      onChange={(e) => {
                                        setCouponInput(
                                          e.target.value.toUpperCase()
                                        );

                                        setCouponError("");
                                      }}
                                    />

                                    <button
                                      type="button"
                                      onClick={
                                        selectedCoupon
                                          ? handleRemoveCoupon
                                          : handleApplyCoupon
                                      }
                                      className={
                                        selectedCoupon
                                          ? "btn remove-coupon-btn position-absolute"
                                          : "btn position-absolute"
                                      }
                                    >
                                      {selectedCoupon ? "Remove" : "Apply"}
                                    </button>

                                  </div>

                                  {/* ============================= */}
                                  {/* SUCCESS */}
                                  {/* ============================= */}

                                  {selectedCoupon && (
                                    <p className="copn-msge my-2">
                                      Congratulations! Instant Discount of ₹
                                      {couponDiscount.toLocaleString("en-IN")}
                                      {" "}has been applied successfully.
                                    </p>
                                  )}

                                  {/* ============================= */}
                                  {/* ERROR */}
                                  {/* ============================= */}

                                  {couponError && (
                                    <div className="alert alert-danger py-2 px-3 mt-2 mb-0">
                                      {couponError}
                                    </div>
                                  )}

                                </div>


                                {/* ============================= */}
                                {/* COUPON LIST */}
                                {/* ============================= */}

                                <div className="deiwhrwerwer">

                                  {couponCode && couponCode.length > 0 ? (

                                    couponCode
                                      .filter(
                                        (coupon) =>
                                          Number(coupon.status) === 1
                                      )
                                      .slice(0, 4)
                                      .map((coupon) => {

                                        const minimumAmount = Number(
                                          coupon.min_order_amount || 0
                                        );

                                        const couponValue = Number(
                                          coupon.value || 0
                                        );

                                        const isSelected =
                                          selectedCoupon?.id === coupon.id;

                                        const isEligible =
                                          totallAmountt >= minimumAmount;

                                        return (
                                          <label
                                            htmlFor={`main-coupon-${coupon.id}`}
                                            className={`coupon-card ${isSelected
                                              ? "coupon-card-selected"
                                              : ""
                                              }`}
                                            key={coupon.id}
                                            style={{
                                              cursor: isEligible
                                                ? "pointer"
                                                : "not-allowed",
                                              opacity: isEligible
                                                ? 1
                                                : 0.6,
                                            }}
                                          >

                                            <input
                                              type="radio"
                                              checked={isSelected}
                                              onChange={() => {
                                                if (isEligible) {
                                                  handleSelectedModal(
                                                    coupon.code
                                                  );
                                                }
                                              }}
                                              name="main-coupon"
                                              id={`main-coupon-${coupon.id}`}
                                              className="d-none position-absolute"
                                              disabled={!isEligible}
                                            />

                                            {/* ============================= */}
                                            {/* TOP */}
                                            {/* ============================= */}

                                            <div className="coupon-top d-flex align-items-center justify-content-between mb-1">

                                              <div className="dagsjrsfwertt d-flex align-items-center gap-2 px-2 py-1">

                                                <img
                                                  src="/images/discount.png"
                                                  className="coupon-icon"
                                                  alt="Discount"
                                                />

                                                <strong className="frgrfg5559">
                                                  {coupon.code}
                                                </strong>

                                              </div>

                                              <span className="discount">

                                                {coupon.type === "fixed"
                                                  ? `₹${couponValue.toLocaleString(
                                                    "en-IN"
                                                  )} off`
                                                  : `${couponValue}% off`}

                                              </span>

                                            </div>


                                            {/* ============================= */}
                                            {/* DESCRIPTION */}
                                            {/* ============================= */}

                                            <p
                                              className="desc mb-0"
                                              style={{
                                                whiteSpace: "pre-line",
                                              }}
                                            >
                                              {coupon.coupon_description}
                                            </p>


                                            {/* ============================= */}
                                            {/* MINIMUM AMOUNT */}
                                            {/* ============================= */}

                                            <small className="text-muted d-block mt-2">

                                              Min. booking amount: ₹
                                              {minimumAmount.toLocaleString(
                                                "en-IN"
                                              )}

                                            </small>


                                            {/* ============================= */}
                                            {/* NOT ELIGIBLE */}
                                            {/* ============================= */}

                                            {!isEligible && (
                                              <small className="text-danger d-block mt-1">

                                                Add ₹
                                                {(
                                                  minimumAmount -
                                                  totallAmountt
                                                ).toLocaleString(
                                                  "en-IN"
                                                )}
                                                {" "}more to use this coupon.

                                              </small>
                                            )}

                                          </label>
                                        );
                                      })

                                  ) : (

                                    <div className="text-center py-3">
                                      <p className="text-muted mb-0">
                                        No coupons available
                                      </p>
                                    </div>

                                  )}

                                </div>

                              </div>
                            </div>


                            {/* ============================= */}
                            {/* VIEW ALL COUPONS */}
                            {/* ============================= */}

                            {couponCode &&
                              couponCode.filter(
                                (coupon) =>
                                  Number(coupon.status) === 1
                              ).length > 4 && (

                                <div className="fgderhsraerr text-center">

                                  <button
                                    type="button"
                                    onClick={handleAllModalToggle}
                                    className="btn sgsfeqaedqrrr pb-2"
                                  >
                                    View All Coupons
                                  </button>

                                </div>

                              )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {current === 1 && (
              <>
                <div className="fgerfer88 flight-wrppr">
                  <div className="row">
                    {/* Main Content - Left Column */}
                    <div className="col-lg-9">
                      <div className="sdfhgfrfrftr">
                        {/* Traveller Details */}
                        <div className="huikgh56 mt-0">
                          <div className="card-box">
                            <h5 className="mb-3">Traveller Details</h5>

                            {/* Login Box */}
                            {!isLoggedIn && (
                              <div className="login-box mb-3 px-0 py-2 text-center">
                                <span>
                                  <i
                                    style={{ color: "var(--main-green-color)" }}
                                    className="bi bi-lock-fill"
                                  ></i>{" "}
                                  Log in to view your saved traveller list, unlock amazing
                                  deals & much more!
                                </span>{" "}
                                <button
                                  type="button"
                                  onClick={() => setLoginRegModal(true)}
                                  className="btn btn-link p-0 ms-1"
                                  style={{
                                    color: "var(--blue-primary-color)",
                                    fontWeight: 500,
                                    textDecoration: "none",
                                  }}
                                >
                                  LOGIN NOW
                                </button>
                              </div>
                            )}

                            {/* Adult Section */}
                            {/* <div className="d-flex justify-content-between align-items-center mb-2">
                                      <div className="section-title">👤 ADULT (12 yrs+)</div>
                                      <small>0/1 added</small>
                                    </div> */}

                            {/* Important */}
                            {/* <div className="important-box mb-3">
                                      <strong>Important:</strong> Enter name as mentioned on
                                      your passport or Government approved IDs.
                                    </div> */}

                            {/* Add Adult */}
                            {/* <div className="add-box mb-4">
                                      <p className="mb-2">
                                        You have not added any adults to the list
                                      </p>
                                      <a
                                        href="/"
                                        className="add-link"
                                        onClick={() => alert("Add adult functionality")}
                                      >
                                        + ADD NEW ADULT
                                      </a>
                                    </div> */}

                            {/* =========================
                                          ADULT SECTION
                                    ========================= */}

                            <div className="card-box">
                              <div className="d-flex justify-content-between align-items-center mb-2">
                                <div className="section-title">👤 ADULT (12 yrs+)</div>

                                <small>
                                  {adultForms.length}/{adultCount} added
                                </small>
                              </div>

                              <div className="important-box mb-3">
                                <strong>Important:</strong>
                                Enter name as mentioned on your passport or Government
                                approved IDs.
                                <br />
                                Please ensure that the Frequent Flyer No entered here is
                                against the same passenger name otherwise the points
                                will not be updated by the airline.
                              </div>

                              {/* Adult Forms */}

                              {adultForms.map((adult, index) => (
                                <div className="border rounded mb-3" key={index}>
                                  <div className="d-flex justify-content-between align-items-center p-3 bg-light">
                                    <div>
                                      <input
                                        type="checkbox"
                                        checked
                                        readOnly
                                        className="form-check-input me-2"
                                      />

                                      <strong>ADULT {index + 1}</strong>
                                    </div>

                                    <button
                                      className="btn btn-sm btn-link text-danger text-decoration-none"
                                      onClick={() => handleRemoveAdult(index)}
                                    >
                                      ×
                                    </button>
                                  </div>

                                  <div className="p-3">
                                    {/* <div className="row g-3"> */}
                                    <AdultFields
                                      adult={adult}
                                      index={index}
                                      countryCode={countryCode}
                                      adultRule={adultRule}
                                      handleAdultChange={handleAdultChange}
                                    />
                                    {/* </div> */}

                                    {/* Frequent Flyer */}

                                    <div className="mt-3">
                                      <button
                                        type="button"
                                        className="btn btn-link p-0 text-decoration-none"
                                        onClick={() => toggleFF("adult", index)}
                                      >
                                        <strong>Frequent Flyer Number</strong>

                                        <small className="ms-1">
                                          (Avail extra benefits & earn points)
                                        </small>
                                      </button>
                                    </div>

                                    {adult.showFF && (
                                      <div className="row mt-2">
                                        <div className="col-md-4">
                                          <label>Frequent Flyer Airline</label>

                                          <select
                                            className="form-select"
                                            value={adult.airline}
                                            onChange={(e) =>
                                              handleAdultChange(
                                                index,
                                                "airline",
                                                e.target.value,
                                              )
                                            }
                                          >
                                            <option value="">Select Airline</option>

                                            <option value="AI">Air India</option>

                                            <option value="6E">IndiGo</option>

                                            <option value="UK">Vistara</option>
                                          </select>
                                        </div>

                                        <div className="col-md-4">
                                          <label>Frequent Flyer No</label>

                                          <input
                                            className="form-control"
                                            value={adult.ffNumber}
                                            onChange={(e) =>
                                              handleAdultChange(
                                                index,
                                                "ffNumber",
                                                e.target.value,
                                              )
                                            }
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}

                              {/* Empty Message */}

                              {adultForms.length === 0 && (
                                <div className="add-box mb-3">
                                  <p>You have not added any adults to the list</p>
                                </div>
                              )}
                              {/* Add Adult */}
                              {adultForms.length < adultCount ? (
                                <button
                                  className="btn btn-link p-0"
                                  onClick={handleAddAdult}
                                >
                                  + ADD NEW ADULT
                                </button>
                              ) : (
                                <div className="alert alert-warning mt-3 mb-0">
                                  You have already selected{" "}
                                  <strong>{adultCount}</strong> ADULT(s). Remove one
                                  before adding a new one.
                                </div>
                              )}
                            </div>
                            {/* =========================
                                            CHILD SECTION
                                      ========================= */}
                            {childCount > 0 && (
                              <div className="card-box mt-4">
                                <div className="d-flex justify-content-between align-items-center mb-2">
                                  <div className="section-title">
                                    👦 CHILD (2 - 12 yrs)
                                  </div>
                                  <small>
                                    {childForms.length}/{childCount} added
                                  </small>
                                </div>
                                <div className="important-box mb-3">
                                  <strong>Important:</strong> Enter name exactly as per
                                  Government ID / Passport.
                                </div>
                                {childForms.map((child, index) => (
                                  <div className="border rounded mb-3" key={index}>
                                    <div className="d-flex justify-content-between align-items-center p-3 bg-light">
                                      <strong>CHILD {index + 1}</strong>
                                      <button
                                        type="button"
                                        className="btn btn-link text-danger text-decoration-none"
                                        onClick={() => handleRemoveChild(index)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                    <div className="p-3">
                                      <ChildFields
                                        child={child}
                                        index={index}
                                        childRule={childRule}
                                        handleChildChange={handleChildChange}
                                      />
                                    </div>
                                  </div>
                                ))}
                                {childForms.length === 0 && (
                                  <div className="add-box mb-3">
                                    <p>You have not added any child to the list</p>
                                  </div>
                                )}
                                {childForms.length < childCount ? (
                                  <button
                                    className="btn btn-link p-0"
                                    onClick={handleAddChild}
                                  >
                                    + ADD NEW CHILD
                                  </button>
                                ) : (
                                  <div className="alert alert-warning mt-3 mb-0">
                                    You have already selected{" "}
                                    <strong>{childCount}</strong> CHILD. Remove one
                                    before adding a new one.
                                  </div>
                                )}
                              </div>
                            )}
                            {/* =========================
                                            INFANT SECTION
                                      ========================= */}
                            {infantCount > 0 && (
                              <div className="card-box mt-4">
                                <div className="d-flex justify-content-between align-items-center mb-2">
                                  <div className="section-title">
                                    👶 INFANT (0 - 2 yrs)
                                  </div>

                                  <small>
                                    {infantForms.length}/{infantCount} added
                                  </small>
                                </div>

                                <div className="important-box mb-3">
                                  Infant Date of Birth is mandatory.
                                </div>

                                {infantForms.map((infant, index) => (
                                  <div className="border rounded mb-3" key={index}>
                                    <div className="d-flex justify-content-between align-items-center p-3 bg-light">
                                      <strong>INFANT {index + 1}</strong>

                                      <button
                                        type="button"
                                        className="btn btn-link text-danger text-decoration-none"
                                        onClick={() => handleRemoveInfant(index)}
                                      >
                                        ×
                                      </button>
                                    </div>

                                    <div className="p-3">
                                      <InfantsFields
                                        infant={infant}
                                        index={index}
                                        infantRule={infantRule}
                                        handleInfantChange={handleInfantChange}
                                      />
                                    </div>
                                  </div>
                                ))}

                                {infantForms.length === 0 && (
                                  <div className="add-box mb-3">
                                    <p>You have not added any infant to the list</p>
                                  </div>
                                )}

                                {infantForms.length < infantCount ? (
                                  <button
                                    className="btn btn-link p-0"
                                    onClick={handleAddInfant}
                                  >
                                    + ADD NEW INFANT
                                  </button>
                                ) : (
                                  <div className="alert alert-warning mt-3 mb-0">
                                    You have already selected{" "}
                                    <strong>{infantCount}</strong> INFANT. Remove one
                                    before adding a new one.
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Contact Form */}
                            <p className="mb-2 mt-2 fw-semibold">
                              Booking details will be sent to
                            </p>

                            <div className="row g-3">
                              <div className="col-md-4">
                                <label className="form-label">Country Code</label>
                                <select
                                  className="form-select"
                                  value={billingDetails.billingCountryCode}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingCountryCode: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                >
                                  <option value="">Select Country Code</option>

                                  {countryCode.map((country) => (
                                    <option key={country.id} value={country.phone_code}>
                                      {country.name} ({country.phone_code})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-4">
                                <label className="form-label">Mobile No</label>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Mobile No"
                                  value={billingDetails.billingMobile}
                                  maxLength={10}
                                  onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "");
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingMobile: value,
                                    });
                                    setBillingError("");
                                  }}
                                />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label">Email</label>
                                <input
                                  type="email"
                                  className="form-control"
                                  placeholder="Email"
                                  value={billingDetails.billingEmail}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingEmail: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                />
                              </div>
                              <div className="col-md-12">
                                <label className="form-label">Address</label>
                                <textarea
                                  type="text"
                                  className="form-control"
                                  placeholder="Address"
                                  value={billingDetails.billingAddress}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingAddress: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                ></textarea>
                              </div>
                              <div className="col-md-4">
                                <label className="form-label">District</label>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="District"
                                  value={billingDetails.billingDistrict}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingDistrict: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label">City</label>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="City"
                                  value={billingDetails.billingCity}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingCity: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label">Pincode</label>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Pincode"
                                  maxLength={6}
                                  value={billingDetails.billingPincode}
                                  onChange={(e) => {
                                    setBillingDetails({
                                      ...billingDetails,
                                      billingPincode: e.target.value,
                                    });
                                    setBillingError("");
                                  }}
                                />
                              </div>
                            </div>

                            {/* GST */}
                            <div className="form-check mt-3">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id="gstCheckbox"
                                checked={showGST}
                                onChange={(e) => setShowGST(e.target.checked)}
                              />
                              <label
                                className="form-check-label checkbox-label"
                                htmlFor="gstCheck"
                              >
                                I have a GST number{" "}
                                <span className="text-muted">(Optional)</span>
                              </label>
                            </div>

                            {/* GST Field */}
                            {/* <div id="gstField" className="mt-3 d-none">
                                      <input
                                        type="text"
                                        className="form-control"
                                        placeholder="Enter GST Number"
                                      />
                                    </div> */}
                            {showGST && (
                              <div className="row">
                                <div id="companyname" className="mt-3 col-md-6">
                                  <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Enter Company Name"
                                    value={companyName}
                                    onChange={(e) => setcompanyName(e.target.value)}
                                  />
                                </div>
                                <div id="gstField" className="mt-3 col-md-6">
                                  <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Enter GST Number"
                                    value={gstNumber}
                                    onChange={(e) =>
                                      setGstNumber(e.target.value.toUpperCase())
                                    }
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* State Section */}
                        <div className="dhdsfsd788">
                          <div className="state-box mt-4">
                            <h6 className="fw-semibold">
                              Your State{" "}
                              <small className="text-muted fw-normal">
                                (Required for GST purpose on your tax invoice. You can
                                edit this anytime later in your profile section.)
                              </small>
                            </h6>

                            <div className="mt-2">
                              <label className="form-label">Select the State</label>
                              <select
                                className="form-select state-select"
                                value={billingDetails.billingState}
                                onChange={(e) => {
                                  setBillingDetails({
                                    ...billingDetails,
                                    billingState: e.target.value,
                                  });

                                  setBillingError("");
                                }}
                              >
                                <option value="">Select State</option>
                                <option value="West Bengal">West Bengal</option>
                                <option value="Maharashtra">Maharashtra</option>
                                <option value="Delhi">Delhi</option>
                                <option value="Karnataka">Karnataka</option>
                                <option value="Tamil Nadu">Tamil Nadu</option>
                              </select>
                            </div>

                            <div className="form-check mt-3">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id="saveBilling"
                                checked={saveBilling}
                                onChange={(e) => {
                                  setSaveBilling(e.target.checked);
                                  setBillingError("");
                                }}
                              />
                              <label className="form-check-label" htmlFor="saveBilling">
                                Confirm and save billing details to your profile
                              </label>
                            </div>
                          </div>

                          {billingError && (
                            <div className="text-danger mt-2">{billingError}</div>
                          )}
                        </div>

                        {isBlockAllowed && (
                          <div className="fndyff987er">
                            <div className="trip-card d-flex justify-content-between align-items-center">
                              {/* Left Content */}
                              <div className="d-flex gap-3 align-items-start">
                                {/* Logo */}
                                <div className="sdfsdfdsf">
                                  <img src="/images/fl_small_blue_plain_lock.png" alt="" />
                                </div>

                                <div className="mt-3">
                                  {/* Title */}
                                  <div className="fw-bold" style={{ fontSize: "18px" }}>
                                    Still unsure about this trip? Lock this price!
                                  </div>
                                </div>
                              </div>

                              {/* Button */}
                              <button className="btn btn-outline-primary rounded-pill px-4"
                                onClick={() => {
                                  if (!isLoggedIn) {
                                    setLoginRegModal(true);
                                    return;
                                  }
                                  handleHoldTicket();
                                }}
                              >
                                Lock Now
                              </button>
                            </div>
                          </div>
                        )}

                        {!buttonExists && !hasSeat && (
                          <div className="sdejvfhsikdjl text-end mt-3">
                            <button
                              type="button"
                              className="btn btn-tour rounded-pill px-4"
                              onClick={() => {
                                if (!isLoggedIn) {
                                  setLoginRegModal(true);
                                  return;
                                }

                                handleContinue();

                                if (saveBilling) {
                                  setButtonExists(true);
                                }
                              }}
                            >
                              Continue
                            </button>
                          </div>
                        )}

                        {showSeatMealSection &&
                            (hasSeatOrMeal || hasExtraAddOn) && (
                          <>
                            <div className="ucbhsduodkf mt-4">
                              {/* =========================================================
                                          SEATS / MEALS TAB HEADER
                                      ========================================================= */}
                              <div className="header-block">
                                <ul
                                  className="nav nav-tabs mb-0 ps-0"
                                  id="myTab"
                                  role="tablist"
                                >
                                  {/* ================= SEATS TAB ================= */}
                                  {hasSeatMap && (
                                    <li className="nav-item" role="presentation">
                                      <button
                                        type="button"
                                        className={`nav-link ${activeSeatMealTab === "seats" ? "active" : ""
                                          }`}
                                        id="seats-tab"
                                        role="tab"
                                        aria-selected={activeSeatMealTab === "seats"}
                                        onClick={() => setActiveSeatMealTab("seats")}
                                      >
                                        <img
                                          src="/images/seatda.png"
                                          className="me-1"
                                          alt=""
                                        />
                                        Seats
                                      </button>
                                    </li>
                                  )}

                                  {/* ================= MEALS TAB ================= */}
                                  {hasMeal && (
                                    <li className="nav-item" role="presentation">
                                      <button
                                        type="button"
                                        className={`nav-link ${activeSeatMealTab === "meals" ? "active" : ""
                                          }`}
                                        id="meals-tab"
                                        role="tab"
                                        aria-selected={activeSeatMealTab === "meals"}
                                        onClick={() => setActiveSeatMealTab("meals")}
                                      >
                                        <img
                                          src="/images/fast-food.png"
                                          className="me-1"
                                          alt=""
                                        />
                                        Meals
                                      </button>
                                    </li>
                                  )}

                                  {/* ================= EXTRA ADD-ONS TAB ================= */}
                                  {hasExtraAddOn && (
                                    <li className="nav-item" role="presentation">
                                      <button
                                        type="button"
                                        className={`nav-link ${activeSeatMealTab === "extraAddOns" ? "active" : ""
                                          }`}
                                        id="extra-addons-tab"
                                        role="tab"
                                        aria-selected={activeSeatMealTab === "extraAddOns"}
                                        onClick={() => setActiveSeatMealTab("extraAddOns")}
                                      >
                                        Extra Add-ons
                                      </button>
                                    </li>
                                  )}
                                </ul>
                              </div>

                              {/* =========================================================
                                          TAB CONTENT
                                      ========================================================= */}
                              <div className="tab-content" id="myTabContent">
                                {/* =======================================================
                                            SEATS
                                        ======================================================= */}
                                {hasSeatMap && (
                                  <div
                                    className={`tab-pane ${activeSeatMealTab === "seats" ? "show active" : ""
                                      }`}
                                    id="seats"
                                    role="tabpanel"
                                    aria-labelledby="seats-tab"
                                  >
                                    <div className="duisanfjsdfsf position-relative">
                                      <FlightSeats
                                        seatMap={seatMap}
                                        adultCount={adultCount}
                                        childCount={childCount}
                                        infantCount={infantCount}
                                        selectedSeats={selectedSeats}
                                        setSelectedSeats={setSelectedSeats}
                                        bookingPassengers={bookingPassengers}
                                        onSeatSelectionComplete={
                                          setIsSeatSelectionComplete
                                        }
                                        onSeatChange={(seats) => {
                                          console.log("Selected seats:", seats);
                                          setSelectedSeats(seats);
                                        }}
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* =======================================================
                                              MEALS
                                          ======================================================= */}
                                {hasMeal && (
                                  <div
                                    className={`tab-pane ${activeSeatMealTab === "meals" ? "show active" : ""
                                      }`}
                                    id="meals"
                                    role="tabpanel"
                                    aria-labelledby="meals-tab"
                                  >
                                    <div className="doismkfjhisd py-3">

                                      {/* =====================================================
                                                      HEADER
                                                  ===================================================== */}

                                      <div className="duisnuiherer border-bottom pb-3 mb-3">

                                        <div className="oidiewrwer d-flex justify-content-between mb-3">

                                          <div className="diewirhwerwer">

                                            <h5 className="mb-2">
                                              <b>
                                                {segment?.Origin_City?.replace(
                                                  /\s*\(.*?\)/g,
                                                  "",
                                                )}
                                              </b>

                                              {" - "}

                                              <b>
                                                {segment?.Destination_City?.replace(
                                                  /\s*\(.*?\)/g,
                                                  "",
                                                )}
                                              </b>
                                            </h5>

                                            <h6 className="mb-0">
                                              <span>{selectedMealCount}</span>
                                              {" of "}
                                              <span>{totalPassengers}</span>
                                              {" selected"}
                                            </h6>

                                          </div>

                                          <p className="mb-0">
                                            Select your meal
                                          </p>

                                        </div>


                                        {/* =====================================================
                                                          PASSENGER TABS
                                                      ===================================================== */}

                                        <div className="passenger-tabs d-flex flex-wrap gap-2 mb-3">
                                          {passengerList.map((passenger, index) => {
                                            const passengerName =
                                              `${passenger?.firstName || ""} ${passenger?.lastName || ""
                                                }`.trim() || `Passenger ${index + 1}`;

                                            return (
                                              <button
                                                key={index}
                                                type="button"
                                                className={`passenger-seat-tab btn btn-tour ${activeMealPassenger === index ? "active" : ""
                                                  }`}
                                                onClick={() => setActiveMealPassenger(index)}
                                              >
                                                <span className="pax-label">
                                                  {passengerName}
                                                </span>
                                              </button>
                                            );
                                          })}
                                        </div>


                                        {/* =====================================================
                                                          VEG / NON VEG FILTER
                                                      ===================================================== */}

                                        <div className="dioewiuhrew d-flex gap-2">

                                          {/* ALL */}

                                          <button
                                            type="button"
                                            className={`d-inline-flex align-items-center gap-2 px-3 border rounded-pill bg-white ${activeMealFilter === "all"
                                              ? "border-primary text-primary"
                                              : ""
                                              }`}
                                            onClick={() => setActiveMealFilter("all")}
                                          >
                                            <b>All</b>
                                          </button>


                                          {/* VEG */}

                                          <button
                                            type="button"
                                            className={`d-inline-flex align-items-center gap-2 px-3 border rounded-pill bg-white ${activeMealFilter === "veg"
                                              ? "border-primary text-primary"
                                              : ""
                                              }`}
                                            onClick={() => setActiveMealFilter("veg")}
                                          >
                                            <img
                                              src="/images/veg.png"
                                              alt="Veg"
                                              style={{
                                                width: "16px",
                                                height: "16px",
                                              }}
                                            />

                                            <b>Veg</b>
                                          </button>


                                          {/* NON VEG */}

                                          <button
                                            type="button"
                                            className={`d-inline-flex align-items-center gap-2 px-3 border rounded-pill bg-white ${activeMealFilter === "nonveg"
                                              ? "border-primary text-primary"
                                              : ""
                                              }`}
                                            onClick={() => setActiveMealFilter("nonveg")}
                                          >
                                            <img
                                              src="/images/nonveg.png"
                                              alt="Non Veg"
                                              style={{
                                                width: "16px",
                                                height: "16px",
                                              }}
                                            />

                                            <b>Non Veg</b>
                                          </button>

                                        </div>

                                      </div>

                                      <div className="dmiwejrwer row">
                                        {mealsList
                                          ?.filter((meal) => {

                                            if (activeMealFilter === "all") {
                                              return true;
                                            }

                                            return (
                                              getMealType(meal) === activeMealFilter
                                            );
                                          })
                                          .map((meal, index) => {

                                            const activePaxId =
                                              activeMealPassenger !== null
                                                ? activeMealPassenger + 1
                                                : null;

                                            const selectedMeal =
                                              activePaxId !== null
                                                ? selectedMeals?.[activePaxId - 1]
                                                : null;

                                            const isSelected =
                                              selectedMeal?.SSR_Key === meal?.SSR_Key;

                                            return (
                                              <div
                                                className="col-lg-6 mb-4"
                                                key={`${meal?.SSR_Code}-${index}`}
                                              >
                                                <Meal
                                                  meal={meal}
                                                  mealName={getMealName(meal)}
                                                  mealPrice={getMealPrice(meal)}
                                                  selected={isSelected}
                                                  onSelect={handleMealSelect}
                                                />
                                              </div>
                                            );
                                          })}

                                      </div>


                                      {/* =====================================================
                                                      SELECTED MEALS
                                                  ===================================================== */}

                                      {selectedMealCount > 0 && (
                                        <div className="border rounded-2 p-3 mb-3">
                                          <div className="d-flex justify-content-between align-items-center mb-3">
                                            <h6 className="mb-0">
                                              Selected Meals
                                            </h6>
                                            <h6 className="mb-0">
                                              <b>INR {totalMealPrice}</b>
                                            </h6>
                                          </div>

                                          {Object.entries(selectedMeals).map(
                                            ([passengerIndex, meal]) => {
                                              const passenger =
                                                passengerList?.[
                                                Number(passengerIndex)
                                                ];
                                              const passengerName =
                                                `${passenger?.firstName || ""} ${passenger?.lastName || ""
                                                  }`.trim() ||
                                                `Passenger ${Number(passengerIndex) + 1
                                                }`;
                                              return (
                                                <div
                                                  key={passengerIndex}
                                                  className="d-flex justify-content-between align-items-center border-bottom py-2"
                                                >
                                                  <div>
                                                    <small className="text-muted">
                                                      Passenger {Number(passengerIndex) + 1} - {passengerName}
                                                    </small>
                                                    <p className="mb-0">
                                                      {getMealName(meal)}
                                                    </p>
                                                  </div>

                                                  <div className="d-flex align-items-center gap-3">
                                                    <b>
                                                      {meal?.Currency_Code || "INR"}{" "}
                                                      {getMealPrice(meal)}
                                                    </b>
                                                    <button
                                                      type="button"
                                                      className="btn btn-sm btn-outline-danger"
                                                      onClick={() =>
                                                        handleMealRemove(
                                                          Number(passengerIndex),
                                                        )
                                                      }
                                                    >
                                                      REMOVE
                                                    </button>
                                                  </div>
                                                </div>
                                              );
                                            },
                                          )}
                                        </div>
                                      )}
                                      {/* =====================================================
                                                      INFORMATION
                                                  ===================================================== */}
                                      <div className="idcnuihiwer p-3 rounded-2 d-flex align-items-center gap-2 border mt-2">
                                        <div className="uidnwehruiewr position-relative rounded-circle">
                                          <i className="bi position-absolute top-50 start-50 translate-middle bi-gift"></i>
                                        </div>
                                        <div className="duihsnerew">
                                          <h5 className="mb-1">
                                            All meals are freshly prepared and
                                            hygienically packed.
                                          </h5>
                                          <p className="mb-0">
                                            Availability may vary based on flight
                                            duration.
                                          </p>
                                        </div>
                                      </div>
                                      {/* =====================================================
                                                      SKIP / CONTINUE
                                                  ===================================================== */}
                                      {activeSeatMealTab === "meals" && (
                                        <div className="d-flex align-items-center justify-content-end gap-3 mt-3">
                                          {/* SKIP MEALS */}
                                          <button
                                            type="button"
                                            className="btn skip-btn text-decoration-none"
                                            onClick={handleMealSkip}
                                          >
                                            Skip Meals
                                          </button>
                                          {/* CONTINUE */}
                                          <button
                                            type="button"
                                            className="btn btn-tour rounded-pill px-4"
                                            onClick={handleSeatMealContinue}
                                          >
                                            Continue
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* =======================================================
                                              EXTRA ADD-ONS
                                          ======================================================= */}
                                {hasExtraAddOn && (
                                  <div
                                    className={`tab-pane ${activeSeatMealTab === "extraAddOns" ? "show active" : ""
                                      }`}
                                    id="extraAddOns"
                                    role="tabpanel"
                                    aria-labelledby="extra-addons-tab"
                                  >
                                    <div className="doismkfjhisd py-3">
                                      <div className="d-flex justify-content-between align-items-center mb-3">
                                        <div>
                                          <h5 className="mb-1">Select Extra Add-ons</h5>
                                          <p className="text-muted mb-0">
                                            Choose additional services for your flight
                                          </p>
                                        </div>

                                        <span>{selectedExtraAddOns.length} selected</span>
                                      </div>

                                      <div className="row">
                                        {extraAddOnList.map((addOn, index) => {
                                          const isSelected = selectedExtraAddOns.some(
                                            (item) => item?.SSR_Key === addOn?.SSR_Key
                                          );

                                          const addOnName =
                                            addOn?.SSR_TypeDesc ||
                                            addOn?.SSR_Name ||
                                            addOn?.SSR_Desc ||
                                            addOn?.Description ||
                                            addOn?.SSR_Code ||
                                            "Extra Add-on";

                                          const addOnPrice = getExtraAddOnPrice(addOn);

                                          return (
                                            <div
                                              className="col-lg-6 mb-3"
                                              key={`${addOn?.SSR_Key || addOn?.SSR_Code}-${index}`}
                                            >
                                              <button
                                                type="button"
                                                className={`w-100 text-start border rounded-3 p-3 bg-white ${isSelected ? "border-primary" : ""
                                                  }`}
                                                onClick={() => handleExtraAddOnSelect(addOn)}
                                              >
                                                <div className="d-flex justify-content-between align-items-start">
                                                  <div>
                                                    <h6 className="mb-1">{addOnName}</h6>

                                                    <small className="text-muted">
                                                      {addOn?.SSR_TypeName || ""}
                                                    </small>
                                                  </div>

                                                  <div className="text-end">
                                                    <b>
                                                      {addOn?.Currency_Code || "INR"}{" "}
                                                      {addOnPrice.toFixed(2)}
                                                    </b>

                                                    <div className="mt-2">
                                                      {isSelected ? (
                                                        <span className="badge bg-primary">
                                                          Selected
                                                        </span>
                                                      ) : (
                                                        <span className="badge bg-light text-dark">
                                                          Add
                                                        </span>
                                                      )}
                                                    </div>
                                                  </div>
                                                </div>

                                                {addOn?.SSR_Desc && (
                                                  <p className="mb-0 mt-2 text-muted">
                                                    {addOn.SSR_Desc}
                                                  </p>
                                                )}
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {selectedExtraAddOns.length > 0 && (
                                        <div className="border rounded-3 p-3 mt-2">
                                          <div className="d-flex justify-content-between mb-3">
                                            <h6 className="mb-0">Selected Add-ons</h6>

                                            <b>
                                              INR {extraAddOnCharges.toFixed(2)}
                                            </b>
                                          </div>

                                          {selectedExtraAddOns.map((addOn, index) => (
                                            <div
                                              key={addOn?.SSR_Key || index}
                                              className="d-flex justify-content-between align-items-center border-bottom py-2"
                                            >
                                              <div>
                                                <p className="mb-0">
                                                  {addOn?.SSR_TypeDesc ||
                                                    addOn?.SSR_Name ||
                                                    addOn?.SSR_Code}
                                                </p>
                                              </div>

                                              <div className="d-flex align-items-center gap-3">
                                                <b>
                                                  {addOn?.Currency_Code || "INR"}{" "}
                                                  {getExtraAddOnPrice(addOn).toFixed(2)}
                                                </b>

                                                <button
                                                  type="button"
                                                  className="btn btn-sm btn-outline-danger"
                                                  onClick={() => handleExtraAddOnSelect(addOn)}
                                                >
                                                  REMOVE
                                                </button>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="d-flex align-items-center justify-content-end gap-3 mt-3">
                                        <button
                                          type="button"
                                          className="btn skip-btn text-decoration-none"
                                          onClick={() => {
                                            handleExtraAddOnSkip();
                                            setCurrent(2);
                                          }}
                                        >
                                          Skip Extra Add-ons
                                        </button>

                                        <button
                                          type="button"
                                          className="btn btn-tour rounded-pill px-4"
                                          onClick={() => {
                                            handleSeatMealContinue();
                                            setCurrent(2);
                                          }}
                                        >
                                          Continue
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* =========================================================
                                        CONTINUE BUTTON
                                    ========================================================= */}
                            {activeSeatMealTab === "seats" && (
                              <div className="d-flex align-items-center justify-content-end gap-3 mt-3">

                                {/* SKIP SEAT */}
                                <button
                                  type="button"
                                  className="btn btn-link skip-btn text-muted text-decoration-none"
                                  onClick={handleSeatSkip}
                                >
                                  Skip Seat Selection
                                </button>

                                {/* CONTINUE */}
                                <button
                                  type="button"
                                  className="btn btn-tour rounded-pill px-4"
                                  onClick={() => {
                                    handleSeatMealContinue();                                    
                                  }}
                                >
                                  Continue
                                </button>

                              </div>
                            )}

                            {/* =========================================================
                                        MEAL CONTINUE BUTTON
                                        Optional - use this for next step after meals
                                    ========================================================= */}
                            {/* =========================================================
                                          MEAL CONTINUE
                                      ========================================================= */}
                            {/* {activeSeatMealTab === "meals" && (
                                          <div className="d-flex align-items-center gap-3 mt-3">
                                              <button
                                                  type="button"
                                                  className="btn btn-link text-muted text-decoration-none"
                                                  onClick={handleMealSkip}
                                              >
                                                  Skip Meals
                                              </button>
                                              <button
                                                  type="button"
                                                  className="btn btn-primary rounded-pill px-4"
                                                  onClick={handleSeatMealContinue}
                                              >
                                                  Continue
                                              </button>

                                          </div>
                                      )} */}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Sidebar - Right Column */}
                    <div className="col-lg-3">
                      <div className="sticky-top">
                        {/* SUMMARY */}
                        <div className="fgdfgdf mb-3">
                          <div className="summary overflow-hidden p-0">
                            <h6 className="mb-0 px-3 py-2">
                              <i className="bi me-1 bi-wallet"></i> Fare Summary
                            </h6>

                            <div className="diewnjrjwer p-3 py-0">
                              <table className="table mb-0">
                                {/* Base Fare */}
                                <tr>
                                  <td>Base Fare</td>

                                  <td>₹ {totalBaseFare.toLocaleString("en-IN")}</td>
                                </tr>

                                {/* Adult */}
                                {adultFare && adultCount > 0 && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Adult(s) ({adultCount} X ₹{" "}
                                      {adultBaseFare.toLocaleString("en-IN")})
                                    </td>

                                    <td>
                                      ₹ {adultTotal.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {/* Child */}
                                {childFare && childCount > 0 && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Children ({childCount} X ₹{" "}
                                      {childBaseFare.toLocaleString("en-IN")})
                                    </td>

                                    <td>
                                      ₹ {childTotal.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}


                                {/* Infant */}
                                {infantFare && infantCount > 0 && (
                                  <tr>
                                    <td className="asdfsdfsdf">
                                      Infant ({infantCount} X ₹{" "}
                                      {infantBaseFare.toLocaleString("en-IN")})
                                    </td>

                                    <td>
                                      ₹ {infantTotal.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {/* Airport Taxes */}
                                <tr>
                                  <td
                                    className="asdfsdfsdf"
                                    style={{ borderBottom: 0 }}
                                  >
                                    Taxes and Surcharges
                                  </td>

                                  <td style={{ borderBottom: 0 }}>
                                    ₹ {taxesAndSurchargesTotal.toLocaleString("en-IN")}
                                  </td>
                                </tr>

                                {seatCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Seat Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {seatCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {mealCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Meal Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {mealCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {extraBaggageCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Extra Baggage
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {extraBaggageCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {extraAddOnCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Extra Add-ons
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {extraAddOnCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {otherCharges > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{ borderBottom: 0 }}
                                    >
                                      Other Charges
                                    </td>

                                    <td style={{ borderBottom: 0 }}>
                                      ₹ {otherCharges.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}

                                {/* ============================= */}
                                {/* COUPON DISCOUNT */}
                                {/* ============================= */}

                                {selectedCoupon && couponDiscount > 0 && (
                                  <tr>
                                    <td
                                      className="asdfsdfsdf"
                                      style={{
                                        color: "#198754",
                                        fontWeight: 500,
                                      }}
                                    >
                                      Coupon Discount
                                      <span className="ms-1">
                                        ({selectedCoupon.code})
                                      </span>
                                    </td>

                                    <td
                                      style={{
                                        color: "#198754",
                                        fontWeight: 500,
                                      }}
                                    >
                                      - ₹{" "}
                                      {couponDiscount.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                )}


                                {/* Divider */}
                                <tr>
                                  <td
                                    colSpan="2"
                                    className="py-0"
                                    style={{ borderBottom: 0 }}
                                  >
                                    <hr className="m-0 p-0" />
                                  </td>
                                </tr>

                                {/* Total */}
                                <tr className="ojdeopekwrer">
                                  <td style={{ fontWeight: 600 }}>Total Amount</td>

                                  <td style={{ fontWeight: 600 }}>
                                    ₹ {(
                                      finalAmount
                                    ).toLocaleString("en-IN")}

                                    {/* ₹ {(
                                                selectedCoupon
                                                  ? finalAmount
                                                  : totalAmount
                                              ).toLocaleString("en-IN")} */}
                                  </td>
                                </tr>
                              </table>
                            </div>
                          </div>
                        </div>
                        {/* COUPON */}
                        <div className="dfdff5585">
                          <div className="coupon-box">
                            {/* ============================= */}
                            {/* HEADER */}
                            {/* ============================= */}

                            <div className="hjhjk">
                              <h6 className="mb-0 px-3 py-2">
                                <i className="bi me-1 bi-tags"></i>
                                Coupon Codes
                              </h6>

                              <div className="bg-white udnjeweopelr px-3 mt-3">

                                {/* ============================= */}
                                {/* COUPON INPUT */}
                                {/* ============================= */}

                                <div className="deiwhrwerwer position-relative mb-3">
                                  <div className="position-relative">

                                    <input
                                      type="text"
                                      className="form-control"
                                      placeholder="Enter coupon code"
                                      value={couponInput}
                                      onChange={(e) => {
                                        setCouponInput(
                                          e.target.value.toUpperCase()
                                        );

                                        setCouponError("");
                                      }}
                                    />

                                    <button
                                      type="button"
                                      onClick={
                                        selectedCoupon
                                          ? handleRemoveCoupon
                                          : handleApplyCoupon
                                      }
                                      className={
                                        selectedCoupon
                                          ? "btn remove-coupon-btn position-absolute"
                                          : "btn position-absolute"
                                      }
                                    >
                                      {selectedCoupon ? "Remove" : "Apply"}
                                    </button>

                                  </div>

                                  {/* ============================= */}
                                  {/* SUCCESS */}
                                  {/* ============================= */}

                                  {selectedCoupon && (
                                    <p className="copn-msge my-2">
                                      Congratulations! Instant Discount of ₹
                                      {couponDiscount.toLocaleString("en-IN")}
                                      {" "}has been applied successfully.
                                    </p>
                                  )}

                                  {/* ============================= */}
                                  {/* ERROR */}
                                  {/* ============================= */}

                                  {couponError && (
                                    <div className="alert alert-danger py-2 px-3 mt-2 mb-0">
                                      {couponError}
                                    </div>
                                  )}

                                </div>


                                {/* ============================= */}
                                {/* COUPON LIST */}
                                {/* ============================= */}

                                <div className="deiwhrwerwer">

                                  {couponCode && couponCode.length > 0 ? (

                                    couponCode
                                      .filter(
                                        (coupon) =>
                                          Number(coupon.status) === 1
                                      )
                                      .slice(0, 4)
                                      .map((coupon) => {

                                        const minimumAmount = Number(
                                          coupon.min_order_amount || 0
                                        );

                                        const couponValue = Number(
                                          coupon.value || 0
                                        );

                                        const isSelected =
                                          selectedCoupon?.id === coupon.id;

                                        const isEligible =
                                          totallAmountt >= minimumAmount;

                                        return (
                                          <label
                                            htmlFor={`main-coupon-${coupon.id}`}
                                            className={`coupon-card ${isSelected
                                              ? "coupon-card-selected"
                                              : ""
                                              }`}
                                            key={coupon.id}
                                            style={{
                                              cursor: isEligible
                                                ? "pointer"
                                                : "not-allowed",
                                              opacity: isEligible
                                                ? 1
                                                : 0.6,
                                            }}
                                          >

                                            <input
                                              type="radio"
                                              checked={isSelected}
                                              onChange={() => {
                                                if (isEligible) {
                                                  handleSelectedModal(
                                                    coupon.code
                                                  );
                                                }
                                              }}
                                              name="main-coupon"
                                              id={`main-coupon-${coupon.id}`}
                                              className="d-none position-absolute"
                                              disabled={!isEligible}
                                            />

                                            {/* ============================= */}
                                            {/* TOP */}
                                            {/* ============================= */}

                                            <div className="coupon-top d-flex align-items-center justify-content-between mb-1">

                                              <div className="dagsjrsfwertt d-flex align-items-center gap-2 px-2 py-1">

                                                <img
                                                  src="/images/discount.png"
                                                  className="coupon-icon"
                                                  alt="Discount"
                                                />

                                                <strong className="frgrfg5559">
                                                  {coupon.code}
                                                </strong>

                                              </div>

                                              <span className="discount">

                                                {coupon.type === "fixed"
                                                  ? `₹${couponValue.toLocaleString(
                                                    "en-IN"
                                                  )} off`
                                                  : `${couponValue}% off`}

                                              </span>

                                            </div>


                                            {/* ============================= */}
                                            {/* DESCRIPTION */}
                                            {/* ============================= */}

                                            <p
                                              className="desc mb-0"
                                              style={{
                                                whiteSpace: "pre-line",
                                              }}
                                            >
                                              {coupon.coupon_description}
                                            </p>


                                            {/* ============================= */}
                                            {/* MINIMUM AMOUNT */}
                                            {/* ============================= */}

                                            <small className="text-muted d-block mt-2">

                                              Min. booking amount: ₹
                                              {minimumAmount.toLocaleString(
                                                "en-IN"
                                              )}

                                            </small>


                                            {/* ============================= */}
                                            {/* NOT ELIGIBLE */}
                                            {/* ============================= */}

                                            {!isEligible && (
                                              <small className="text-danger d-block mt-1">

                                                Add ₹
                                                {(
                                                  minimumAmount -
                                                  totallAmountt
                                                ).toLocaleString(
                                                  "en-IN"
                                                )}
                                                {" "}more to use this coupon.

                                              </small>
                                            )}

                                          </label>
                                        );
                                      })

                                  ) : (

                                    <div className="text-center py-3">
                                      <p className="text-muted mb-0">
                                        No coupons available
                                      </p>
                                    </div>

                                  )}

                                </div>

                              </div>
                            </div>


                            {/* ============================= */}
                            {/* VIEW ALL COUPONS */}
                            {/* ============================= */}

                            {couponCode &&
                              couponCode.filter(
                                (coupon) =>
                                  Number(coupon.status) === 1
                              ).length > 4 && (

                                <div className="fgderhsraerr text-center">

                                  <button
                                    type="button"
                                    onClick={handleAllModalToggle}
                                    className="btn sgsfeqaedqrrr pb-2"
                                  >
                                    View All Coupons
                                  </button>

                                </div>

                              )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {current === 2 && (
              <>
                {/* flight booking modal start */}

                <div
                  className="flight-booking-modal d-flex flex-column bg-white p-3"
                >
                  {/* Header */}
                  <div className="flight-booking-modal-header d-flex align-items-center justify-content-between pb-2">
                    <h5 className="mb-0">
                      <b>Your Booking Summary</b>
                    </h5>
                  </div>

                  <div className="cjiknsjikdninef">
                    <div className="row">
                      <div className="col-lg-9">
                        {/* Body */}
                        <div className="all-coupon-modal-body">
                          <div className="idhijweoijorwekrwer">
                            {/* Flight Information */}
                            <div className="booking-flight-info border-bottom py-3 mb-3">
                              <div className="d-flex justify-content-between align-items-center">
                                <div className="d-flex align-items-center gap-2">
                                  <div className="duinjikijfe p-3 text-center">
                                    <i class="fa-solid fa-plane-up"></i>
                                  </div>

                                  <div className="ibinihiewr">
                                    {/* <span className="text-muted small">Departure</span> */}
                                    <h6 className="mb-1">
                                      {segment?.Origin_City} → {segment?.Destination_City}
                                    </h6>

                                    <p className="mb-0">{formatDepartureDateTime(segment?.Departure_DateTime)}</p>
                                  </div>
                                </div>

                                <div className="indjeinfisf px-2 py-1 text-center">
                                  <p className="mb-0">{segment?.Airline_Name}</p>

                                  <p className="d-block text-muted mb-0">{segment?.Airline_Code}{" "}{segment?.Flight_Number}</p>
                                </div>
                              </div>
                            </div>

                            {/* Passenger Details */}
                            <div className="booking-summary-section pb-3">
                              <h6 className="fw-bold mb-3">Passenger & Seat Details</h6>

                              <div className="ergvdfsdd d-flex justify-content-between mb-3">
                                <div className="text-muted d-flex">
                                  <i className="fa-solid fa-users me-2"></i>

                                  <div className="duibjenhewrwer">
                                    <p className="jinkmnjsdf mb-1">Passengers</p>

                                    <div className="d-flex flex-wrap gap-2">
                                      {adultCount > 0 && (
                                        <span className="badge bg-light text-dark border">
                                          {adultCount} Adult
                                          {adultCount > 1 ? "s" : ""}
                                        </span>
                                      )}
                                      {childCount > 0 && (
                                        <span className="badge bg-light text-dark border">
                                          {childCount} Child
                                          {childCount > 1 ? "ren" : ""}
                                        </span>
                                      )}
                                      {infantCount > 0 && (
                                        <span className="badge bg-light text-dark border">
                                          {infantCount} Infant
                                          {infantCount > 1 ? "s" : ""}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <p className="uinfiknke mb-0">
                                  {totalPassengers}{" "}
                                  {totalPassengers === 1
                                    ? "Passenger"
                                    : "Passengers"}
                                </p>
                              </div>

                              <div className="ergvdfsdd d-flex justify-content-between mb-3">
                                <div className="dhbnubfhusfdf d-flex align-items-center">
                                  <i className="fa-solid me-2 fa-table-cells-large"></i>

                                  <p className="jinkmnjsdf mb-0">Cabin Class</p>
                                </div>

                                <p className="uinfiknke mb-0">{cabinClassName}</p>
                              </div>

                              <div className="ergvdfsdd d-flex justify-content-between mb-3">
                                <div className="dhbnubfhusfdf d-flex align-items-center">
                                  <i className="fa-solid me-2 fa-chair"></i>

                                  <p className="jinkmnjsdf mb-0">Seats</p>
                                </div>

                                <p className="uinfiknke mb-0">
                                  {selectedSeatCount}{" "}
                                  {selectedSeatCount === 1
                                    ? "Seat"
                                    : "Seats"}
                                </p>
                              </div>

                              <div className="ergvdfsdd d-flex justify-content-between">
                                <div className="dhbnubfhusfdf d-flex align-items-center">
                                  <i className="fa-solid fa-suitcase-rolling me-2"></i>
                                  <p className="jinkmnjsdf mb-0">Baggage</p>
                                </div>

                                <div className="uidbjewh d-flex align-items-center">
                                  {adultCount > 0 && (
                                    <p className="uinfiknke mb-0">  {adultFare?.Free_Baggage?.Check_In_Baggage || "15 Kgs"} / Adult</p>
                                  )}
                                  {childCount > 0 && (
                                    <p className="uinfiknke mb-0">  {childFare?.Free_Baggage?.Check_In_Baggage || "15 Kgs"} / Child</p>
                                  )}
                                  {infantCount > 0 && (
                                    <p className="uinfiknke mb-0">  {infantFare?.Free_Baggage?.Check_In_Baggage || "0 Kg"} / Infant</p>
                                  )}
                                </div>
                              </div>
                              {bookingPassengers.length > 0 && (
                                <div className="mt-3">

                                  <div className="small fw-bold text-muted mb-2">
                                    Passenger Details
                                  </div>
                                  {bookingPassengers.map(
                                    (passenger, index) => {

                                      const passengerSeat =
                                        selectedSeatList?.[index];

                                      const passengerMeal =
                                        selectedMealList?.[index];


                                      const passengerName = [
                                        passenger?.title,
                                        passenger?.firstName ||
                                        passenger?.First_Name,
                                        passenger?.lastName ||
                                        passenger?.Last_Name,
                                      ]
                                        .filter(Boolean)
                                        .join(" ");


                                      return (
                                        <div
                                          key={`${passenger.passengerType}-${index}`}
                                          className="border rounded-3 p-3 mb-2"
                                        >

                                          {/* Name */}

                                          <div className="d-flex justify-content-between align-items-start">

                                            <div>

                                              <strong>
                                                {passengerName ||
                                                  `Passenger ${index + 1}`}
                                              </strong>

                                              <div className="small text-muted">
                                                {passenger.passengerType}
                                              </div>

                                            </div>


                                            {/* Passenger number */}

                                            <span className="badge bg-light text-dark border">
                                              PAX {index + 1}
                                            </span>

                                          </div>


                                          {/* Seat + Meal */}

                                          <div className="row mt-3">

                                            {/* Seat */}

                                            <div className="col-6">

                                              <div className="small text-muted">
                                                <i className="fa-solid fa-chair me-1"></i>
                                                Seat
                                              </div>

                                              <strong>
                                                {passengerSeat?.Seat_Name ||
                                                  passengerSeat?.SeatNumber ||
                                                  passengerSeat?.seatNumber ||
                                                  passengerSeat?.seat ||
                                                  passengerSeat?.description ||
                                                  "Not Selected"}
                                              </strong>

                                            </div>


                                            {/* Meal */}

                                            <div className="col-6">

                                              <div className="small text-muted">
                                                <i className="fa-solid fa-utensils me-1"></i>
                                                Meal
                                              </div>

                                              <strong>
                                                {passengerMeal?.SSR_TypeDesc ||
                                                  passengerMeal?.SSR_Name ||
                                                  passengerMeal?.Meal_Name ||
                                                  passengerMeal?.MealName ||
                                                  passengerMeal?.name ||
                                                  "No Meal"}
                                              </strong>

                                            </div>

                                          </div>

                                        </div>
                                      );
                                    }
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="col-lg-3">
                        <div className="hjhjk">
                          {/* Fare Breakdown */}
                          <div className="booking-fare-section">
                            <h6 className="fw-bold jubjknusfsdf mb-3 px-3 py-2">Fare Breakdown</h6>

                            <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">
                              <p className="mb-0">Base Fare</p>

                              <p className="mb-0">{formatAmount(baseFare)}</p>
                            </div>

                            <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">
                              <p className="mb-0">Taxes & Fees</p>

                              <p className="mb-0"> {formatAmount(taxAmount)}</p>
                            </div>

                            {seatCharges > 0 && (
                              <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">

                                <p className="mb-0">
                                  Seat Charges
                                </p>

                                <p className="mb-0">
                                  {formatAmount(seatCharges)}
                                </p>
                              </div>
                            )}
                            {/* Meal Charges */}
                            {mealCharges > 0 && (
                              <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">

                                <p className="mb-0">
                                  Meal Charges
                                </p>

                                <p className="mb-0">
                                  {formatAmount(mealCharges)}
                                </p>

                              </div>
                            )}
                            {/* Baggage Charges */}
                            {extraBaggageCharges > 0 && (
                              <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">
                                <p className="mb-0">
                                  {/* <i className="fa-solid fa-suitcase-rolling me-2"></i> */}
                                  Extra Baggage
                                </p>

                                <p className="mb-0">
                                  {formatAmount(extraBaggageCharges)}
                                </p>
                              </div>
                            )}
                            {/* Extra Add-on Charges */}
                            {extraAddOnCharges > 0 && (
                              <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">
                                <p className="mb-0">
                                  Extra Add-ons
                                </p>

                                <p className="mb-0">
                                  {formatAmount(extraAddOnCharges)}
                                </p>
                              </div>
                            )}
                            {/* Other Charges */}

                            {otherCharges > 0 && (
                              <div className="px-3 ihinoioijosdkf d-flex justify-content-between mb-2">

                                <p className="mb-0">
                                  Other Charges
                                </p>

                                <p className="mb-0">
                                  {formatAmount(otherCharges)}
                                </p>

                              </div>
                            )}

                            {/* ============================= */}
                            {/* COUPON DISCOUNT */}
                            {/* ============================= */}

                            {selectedCoupon && couponDiscount > 0 && (
                              <div className="px-3 d-flex justify-content-between mb-2">
                                <p className="mb-0 coupon-details">
                                  Coupon Discount
                                  <span className="ms-1">
                                    ({selectedCoupon.code})
                                  </span>
                                </p>

                                <p className="mb-0 coupon-details">
                                  - {" "}{formatAmount(couponDiscount)}
                                </p>
                              </div>
                            )}


                            {/* Discount */}

                            {/* {discountAmount > 0 && (
                              <div className="d-flex justify-content-between text-success">

                                <span>
                                  Discount
                                </span>

                                <span>
                                  - {formatAmount(discountAmount)}
                                </span>

                              </div>
                            )} */}
                          </div>

                          {selectedSeatList.length > 0 && (
                            <div className="fsdgefrsdf fsdgefrsdfa p-3 m-2">
                              <div className="d-flex justify-content-between mb-2">
                                <div className="d-flex align-items-center gap-1 mb-2">
                                  <div className="iodmosopkfplf">
                                    <img src="/images/car-seat.png" alt="" />
                                  </div>

                                  <h6 className="fw-bold mb-0">
                                    Selected Seats
                                  </h6>
                                </div>

                                <p className="jomkodokofjdf mb-0 small">
                                  {selectedSeatList.length} selected
                                </p>

                              </div>


                              <div className="d-flex flex-wrap gap-2">
                                {selectedSeatList.map(
                                  (seat, index) => (

                                    <div
                                      key={index}
                                      className="border rounded-2 px-3 py-1"
                                    >
                                      <p className="ijkihrtg mb-0">
                                        {seat?.Seat_Name ||
                                          seat?.SeatNumber ||
                                          seat?.seatNumber ||
                                          seat?.seat || seat?.description ||
                                          `Seat ${index + 1}`}
                                      </p>

                                      {Number(
                                        seat?.Total_Amount ??
                                        seat?.TotalAmount ??
                                        seat?.Amount ??
                                        seat?.Price ?? seat?.amount ??
                                        0
                                      ) > 0 && (
                                          <div className="small text-muted">
                                            {formatAmount(
                                              seat?.Total_Amount ??
                                              seat?.TotalAmount ??
                                              seat?.Amount ??
                                              seat?.Price ?? seat?.amount
                                            )}
                                          </div>
                                        )}

                                    </div>

                                  )
                                )}

                              </div>
                            </div>
                          )}
                          {/* ===================================================
                                    SELECTED MEALS
                                ==================================================== */}
                          {selectedMealList.length > 0 && (
                            <div className="fsdgefrsdf fsdgefrsdfb p-3 m-2">
                              <div className="d-flex align-items-center gap-1 mb-2">
                                <div className="iodmosopkfplf">
                                  <img src="/images/fried-rice.png" alt="" />
                                </div>

                                <h6 className="fw-bold mb-0">
                                  Selected Meals
                                </h6>
                              </div>

                              {selectedMealList.map(
                                (meal, index) => (

                                  <div
                                    key={index}
                                    className="omhicnsdmf d-flex justify-content-between align-items-center mb-2"
                                  >

                                    <div>

                                      <p className="mb-0">
                                        {meal?.SSR_TypeDesc ||
                                          meal?.SSR_Name ||
                                          meal?.Meal_Name ||
                                          meal?.MealName ||
                                          "Meal"}
                                      </p>

                                      <small>
                                        Passenger {index + 1}
                                      </small>
                                    </div>


                                    <p className="ibindnvxcv mb-0">
                                      {formatAmount(
                                        meal?.Total_Amount ??
                                        meal?.TotalAmount ??
                                        meal?.Amount ??
                                        meal?.Price ??
                                        0
                                      )}
                                    </p>

                                  </div>

                                )
                              )}

                            </div>
                          )}

                          {/* ===================================================
                                    SELECTED EXTRA ADD-ONS
                                ==================================================== */}
                          {selectedExtraAddOns.length > 0 && (
                            <div className="fsdgefrsdf fsdgefrsdfc p-3 m-2">
                              <div className="d-flex justify-content-between align-items-center mb-3">
                                <div className="d-flex align-items-center gap-1">
                                  <h6 className="fw-bold mb-0">
                                    Selected Extra Add-ons
                                  </h6>
                                </div>

                                <p className="jomkodokofjdf mb-0 small">
                                  {selectedExtraAddOns.length} selected
                                </p>
                              </div>

                              {selectedExtraAddOns.map((addOn, index) => (
                                <div
                                  key={addOn?.SSR_Key || index}
                                  className="omhicnsdmf d-flex justify-content-between align-items-center mb-2"
                                >
                                  <div>
                                    <p className="mb-0">
                                      {addOn?.SSR_TypeDesc ||
                                        addOn?.SSR_Name ||
                                        addOn?.SSR_Desc ||
                                        addOn?.Description ||
                                        addOn?.SSR_Code ||
                                        "Extra Add-on"}
                                    </p>

                                    <small className="text-muted">
                                      {addOn?.SSR_TypeName || ""}
                                    </small>
                                  </div>

                                  <p className="ibindnvxcv mb-0">
                                    {formatAmount(getExtraAddOnPrice(addOn))}
                                  </p>
                                </div>
                              ))}

                              <div className="d-flex justify-content-between border-top pt-2 mt-2">
                                <strong>Extra Add-ons Total</strong>
                                <strong>{formatAmount(extraAddOnCharges)}</strong>
                              </div>
                            </div>
                          )}

                          {/* Total */}
                          <div className="booking-total d-block me-0">
                            <div className="d-flex justify-content-between align-items-center px-3 py-2">
                              <span className="text-muted small d-block">Total Amount</span>

                              <h4 className="mb-0 fw-bold">
                                {(
                                  selectedCoupon
                                    ? formatAmount(finalAmount)
                                    : formatAmount(totallAmountt)
                                )}
                              </h4>
                            </div>
                            {/* 
                              {isBlockAllowed && (
                                  <button
                                      type="button"
                                      className="btn btn-outline-primary px-4"
                                      onClick={handleHoldTicket}
                                  >   
                                      <i className="fa-solid fa-clock me-2"></i>
                                      Hold Ticket
                                  </button>
                              )} */}

                            <button
                              type="button"
                              className="btn btn-tour w-100 px-4"
                              onClick={() => setCurrent(3)}
                            >
                              Continue
                              <i className="fa-solid fa-arrow-right ms-2"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* flight booking modal end */}
              </>
            )}

            {current === 3 && (
              <div className="flight-payment-page">
                <div className="row">
                  {/* ================= LEFT ================= */}
                  <div className="col-lg-9">
                    <div className="flight-detail-card">
                      <div className="flight-detail-top">
                        <div className="d-flex gap-2">
                          <div className="flight-icon">
                            <i className="fa-solid fa-plane"></i>
                          </div>

                          <div className="indhudfnmdsf">
                            <h5 className="mb-0 fw-bold">
                              {segment?.Origin_City}{" "}
                              <i className="fa-solid fa-arrow-right-long"></i>{" "}
                              {lastSegment?.Destination_City}
                            </h5>

                            <div className="flight-summary">
                              <p className="mb-0">{formatFlightDate(segment?.Departure_DateTime)}</p>
                              <p className="mb-0">•</p>
                              <p className="mb-0">{segment?.Airline_Name}</p>
                              <p className="mb-0">•</p>
                              <p className="mb-0">
                                {formatPayTime(segment?.Departure_DateTime)} -{" "}
                                {formatPayTime(lastSegment?.Arrival_DateTime)}
                              </p>
                              <p className="mb-0">•</p>
                              <p className="mb-0">{cabinClassName}</p>
                              <p className="mb-0">•</p>
                              <p className="mb-0">{stops === 0 ? "Non Stop" : `${stops} Stop`}</p>
                              <p className="mb-0">•</p>
                              <p className="mb-0">
                                {segments
                                  .map((seg) => {
                                    const [h, m] = (seg?.Duration || "00:00").split(":");
                                    return `${h}h ${m}m`;
                                  })
                                  .join(" + ")}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {segments.map((seg, index) => (
                        <div className="flight-segment-wrapper" key={seg?.Segment_Id ?? index}>
                          <div className="sector-section">
                            <div className="sector-title">
                              SECTOR {index + 1} OF {segments.length}
                            </div>
                            <div className="sector-route">
                              {seg?.Origin_City} → {seg?.Destination_City}
                            </div>
                            <div className="flight-number">
                              <i className="fa-solid fa-plane"></i>
                              {seg?.Airline_Code} - {seg?.Flight_Number?.trim()}
                            </div>
                            <span className="saver-badge">
                              {repriceFlight?.Fares?.[0]?.ProductClass === "R"
                                ? "SAVER"
                                : repriceFlight?.Fares?.[0]?.ProductClass === "F"
                                  ? "FLEXI"
                                  : repriceFlight?.Fares?.[0]?.ProductClass === "P"
                                    ? "PREMIUM"
                                    : adultFare?.FareClasses?.[0]?.CabinClass}
                            </span>
                          </div>

                          <div className="flight-route-details">
                            <div className="airport-detail">
                              <strong className="time">{formatPayTime(seg?.Departure_DateTime)}</strong>
                              <div>{seg?.Origin_City}</div>
                              <small>{formatFlightDate(seg?.Departure_DateTime)}</small>
                              {seg?.Origin_Terminal && <small>Terminal - {seg.Origin_Terminal}</small>}
                            </div>

                            <div className="duration-detail">
                              <span>{seg?.Duration || "--"}</span>
                              <div className="duration-line"></div>
                              <small>{cabinClassName}</small>
                            </div>

                            <div className="airport-detail arrival">
                              <strong className="time">{formatPayTime(seg?.Arrival_DateTime)}</strong>
                              <div>{seg?.Destination_City}</div>
                              <small>{formatFlightDate(seg?.Arrival_DateTime)}</small>
                              {seg?.Destination_Terminal && (
                                <small>Terminal - {seg.Destination_Terminal}</small>
                              )}
                            </div>

                            <div className="aircraft-info">
                              <div className="aircraft-title">ON THIS AIRCRAFT</div>
                              <div className="baggage-row">
                                <span>Cabin baggage</span>
                                <p className="mb-0">{adultFare?.Free_Baggage?.Hand_Baggage}</p>
                              </div>
                              <div className="baggage-row">
                                <span>Check-in baggage</span>
                                <p className="mb-0">{adultFare?.Free_Baggage?.Check_In_Baggage}</p>
                              </div>
                            </div>
                          </div>

                          {index < segments.length - 1 && (
                            <div className="layover-section">
                              <span>
                                Change of plane / connection at <strong>{seg?.Destination_City}</strong>
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* ===== Traveller details ===== */}
                    <div className="traveller-details-card">
                      <div className="traveller-details-header">
                        <h5>Traveller Details</h5>
                      </div>

                      <div className="traveller-details-body">
                        <table className="traveller-table">
                          <thead>
                            <tr>
                              <th>E-mail</th>
                              <th>Contact No.</th>
                              <th>Adult ({adultsList.length})</th>
                              <th>Child ({childrenList.length})</th>
                              <th>Infant ({infantsList.length})</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>{getPassengerEmail() || "-"}</td>
                              <td>{getPassengerMobile() || "-"}</td>
                              <td>
                                {adultsList.length > 0 ? adultsList.map(getPaxFullName).join(", ") : "-"}
                              </td>
                              <td>
                                {childrenList.length > 0 ? childrenList.map(getPaxFullName).join(", ") : "-"}
                              </td>
                              <td>
                                {infantsList.length > 0 ? infantsList.map(getPaxFullName).join(", ") : "-"}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* ===== Payment methods ===== */}
                    <div className="payment-mode-content">
                      <div className="payment-method-list">
                        {paymentMethods.map((method) => (
                          <button
                            key={method.id}
                            type="button"
                            className={`payment-method ${paymentMethod === method.id ? "active" : ""}`}
                            onClick={() => setPaymentMethod(method.id)}
                          >
                            <div className="payment-method-icon">
                              <img src={method.icon} alt={method.title} />
                            </div>
                            <div>
                              <h5 className="mb-2">{method.title}</h5>
                              <p className="mb-0">{method.desc}</p>
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="payment-content">
                        <div className="payment-placeholder">
                          <h5>{paymentContent[paymentMethod][0]}</h5>
                          <p>{paymentContent[paymentMethod][1]}</p>
                          <strong>Total: {formatRupee(finalAmount)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ================= RIGHT ================= */}
                  <div className="col-lg-3 mt-0">
                    <div className="price-summary-card">
                      <div className="price-summary-header">
                        <h5>Price Summary</h5>
                        <div className="flight-passenger-count">
                          <i className="bi bi-people"></i> {bookingPassengers.length}
                        </div>
                      </div>

                      <div className="dhubewnwer">
                        <div className="price-row">
                          <span><i className="bi me-1 bi-plus-circle-dotted"></i> Base Price</span>
                          <p className="mb-0">{formatRupee(baseFare)}</p>
                        </div>

                        <div className="price-row">
                          <span><i className="bi me-1 bi-plus-circle-dotted"></i> Taxes & Services Fees</span>
                          <p className="mb-0">{formatRupee(taxAmount)}</p>
                        </div>

                        {seatCharges > 0 && (
                          <div className="price-row">
                            <span>Seat Charges</span>
                            <p className="mb-0">{formatRupee(seatCharges)}</p>
                          </div>
                        )}

                        {mealCharges > 0 && (
                          <div className="price-row">
                            <span>Meal Charges</span>
                            <p className="mb-0">{formatRupee(mealCharges)}</p>
                          </div>
                        )}

                        {extraBaggageCharges > 0 && (
                          <div className="price-row">
                            <span>Extra Baggage</span>
                            <p className="mb-0">{formatRupee(extraBaggageCharges)}</p>
                          </div>
                        )}

                        {extraAddOnCharges > 0 && (
                          <div className="price-row">
                            <span>Extra Add-On</span>
                            <p className="mb-0">{formatRupee(extraAddOnCharges)}</p>
                          </div>
                        )}

                        {otherCharges > 0 && (
                          <div className="price-row">
                            <span>Others</span>
                            <p className="mb-0">{formatRupee(otherCharges)}</p>
                          </div>
                        )}

                        {selectedCoupon && couponDiscount > 0 && (
                          <div className="ksdrgnvjksdfbn">
                            <span>
                              Coupon Discount <span className="ms-1">({selectedCoupon.code})</span>
                            </span>
                            <p className="mb-0">- {formatRupee(couponDiscount)}</p>
                          </div>
                        )}

                        <div className="grand-total">
                          <h5 className="mb-0">Grand Total</h5>
                          <h5 className="mb-0">{formatRupee(finalAmount)}</h5>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-tour w-100 mt-3"
                        disabled={paymentLoading}
                        onClick={handleProceedToPay}
                      >
                        {paymentLoading ? "Processing..." : "Proceed to Pay"}
                        {!paymentLoading && <i className="fa-solid fa-arrow-right ms-2"></i>}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <>
              {fareRuleModal && (
                <div
                  className="modal fade show d-block"
                  style={{
                    background: "rgba(0,0,0,.6)",
                    zIndex: 99999,
                  }}
                >
                  <div className="modal-dialog modal-lg modal-dialog-centered">
                    <div className="modal-content">
                      <div className="modal-header py-2">
                        <h5 className="modal-title">Fare Rules</h5>

                        <button
                          className="btn-close"
                          onClick={() => setFareRuleModal(false)}
                        />
                      </div>

                      <div className="modal-body">
                        {/* Tabs */}

                        <ul className="nav nav-tabs mb-4">
                          <li className="nav-item">
                            <button
                              className={`nav-link ${activeTab === "cancel" ? "active" : ""
                                }`}
                              onClick={() => setActiveTab("cancel")}
                            >
                              Cancellation Charges
                            </button>
                          </li>

                          <li className="nav-item">
                            <button
                              className={`nav-link ${activeTab === "reschedule" ? "active" : ""
                                }`}
                              onClick={() => setActiveTab("reschedule")}
                            >
                              Date Change Charges
                            </button>
                          </li>
                        </ul>

                        {/* Cancellation */}

                        <div className="table-wrapper">
                          {activeTab === "cancel" && (
                            <table className="table table-bordered mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th width="50%">
                                    Applicable Time
                                    <br />
                                    (From Scheduled Flight departure)
                                  </th>
                                  <th width="50%">
                                    Charges
                                    <br />
                                    (Per passenger)
                                  </th>
                                </tr>
                              </thead>

                              <tbody>
                                {(() => {
                                  // Collect all cancellation charges from Adult/Child/Infant
                                  const allCharges = allfareDetails.flatMap(
                                    (fareDetail) =>
                                      (fareDetail?.CancellationCharges || []).map(
                                        (charge) => ({
                                          ...charge,
                                          paxType: fareDetail.PAX_Type,
                                        }),
                                      ),
                                  );

                                  // Group charges by duration
                                  const groupedCharges = allCharges.reduce(
                                    (groups, charge) => {
                                      const key = `${charge.DurationFrom}-${charge.DurationTo}-${charge.DurationTypeFrom}-${charge.DurationTypeTo}`;

                                      if (!groups[key]) {
                                        groups[key] = [];
                                      }

                                      groups[key].push(charge);

                                      return groups;
                                    },
                                    {},
                                  );

                                  return Object.values(groupedCharges).map(
                                    (charges, index) => {
                                      const firstCharge = charges[0];

                                      const getPassengerName = (paxType) => {
                                        if (paxType === 0) return "ADULT";
                                        if (paxType === 1) return "CHILD";
                                        if (paxType === 2) return "INFANT";

                                        return "PASSENGER";
                                      };

                                      const formatCharge = (charge) => {
                                        if (!charge) return "₹0";

                                        if (
                                          charge.Value === undefined ||
                                          charge.Value === null ||
                                          charge.Value === ""
                                        ) {
                                          return "₹0";
                                        }

                                        if (charge.ValueType === 1) {
                                          return `${charge.Value}% of Fare`;
                                        }

                                        if (isNaN(Number(charge.Value))) {
                                          return charge.Value;
                                        }

                                        return `₹${Number(charge.Value).toLocaleString("en-IN")}`;
                                      };

                                      return (
                                        <tr key={index}>
                                          {/* Applicable Time */}
                                          <td>
                                            If cancelled between{" "}
                                            <strong>{firstCharge.DurationFrom} </strong>
                                            {firstCharge.DurationTypeFrom === 0
                                              ? "hours"
                                              : "days"}{" "}
                                            to <strong>{firstCharge.DurationTo} </strong>
                                            {firstCharge.DurationTypeTo === 0
                                              ? "hours"
                                              : "days"}{" "}
                                            before departure
                                          </td>

                                          {/* Charge */}
                                          <td style={{ fontWeight: 500 }}>
                                            {charges.map((charge) => (
                                              <div key={charge.paxType} className="mb-1">
                                                <strong>
                                                  {getPassengerName(charge.paxType)}:
                                                </strong>{" "}
                                                {formatCharge(charge)}
                                              </div>
                                            ))}
                                          </td>
                                        </tr>
                                      );
                                    },
                                  );
                                })()}
                              </tbody>
                            </table>
                          )}
                        </div>

                        {/* Reschedule */}

                        {activeTab === "reschedule" && (
                          <table className="table table-bordered mb-0">
                            <thead className="table-light">
                              <tr>
                                <th width="50%">
                                  Applicable Time
                                  <br />
                                  (From Scheduled Flight departure)
                                </th>
                                <th width="50%">
                                  Charges
                                  <br />
                                  (Per passenger)
                                </th>
                              </tr>
                            </thead>

                            <tbody>
                              {(() => {
                                const allCharges = allfareDetails.flatMap(
                                  (fareDetail) =>
                                    (fareDetail?.RescheduleCharges || []).map(
                                      (charge) => ({
                                        ...charge,
                                        paxType: fareDetail.PAX_Type,
                                      }),
                                    ),
                                );

                                const groupedCharges = allCharges.reduce(
                                  (groups, charge) => {
                                    const key = `${charge.DurationFrom}-${charge.DurationTo}-${charge.DurationTypeFrom}-${charge.DurationTypeTo}`;

                                    if (!groups[key]) {
                                      groups[key] = [];
                                    }

                                    groups[key].push(charge);

                                    return groups;
                                  },
                                  {},
                                );

                                const getPassengerName = (paxType) => {
                                  if (paxType === 0) return "ADULT";
                                  if (paxType === 1) return "CHILD";
                                  if (paxType === 2) return "INFANT";

                                  return "PASSENGER";
                                };

                                const formatCharge = (charge) => {
                                  if (!charge) return "₹0";

                                  if (
                                    charge.Value === undefined ||
                                    charge.Value === null ||
                                    charge.Value === ""
                                  ) {
                                    return "₹0";
                                  }

                                  if (charge.ValueType === 1) {
                                    return `${charge.Value}% of Fare`;
                                  }

                                  if (isNaN(Number(charge.Value))) {
                                    return charge.Value;
                                  }

                                  return `₹${Number(charge.Value).toLocaleString("en-IN")}`;
                                };

                                return Object.values(groupedCharges).map(
                                  (charges, index) => {
                                    const firstCharge = charges[0];

                                    return (
                                      <tr key={index}>
                                        <td>
                                          If rescheduled between{" "}
                                          <strong>{firstCharge.DurationFrom} </strong>
                                          {firstCharge.DurationTypeFrom === 0
                                            ? "hours"
                                            : "days"}{" "}
                                          to <strong>{firstCharge.DurationTo} </strong>
                                          {firstCharge.DurationTypeTo === 0
                                            ? "hours"
                                            : "days"}{" "}
                                          before departure
                                        </td>

                                        <td>
                                          {charges.map((charge) => (
                                            <div key={charge.paxType} className="mb-1">
                                              <strong>
                                                {getPassengerName(charge.paxType)}:
                                              </strong>{" "}
                                              {formatCharge(charge)}
                                            </div>
                                          ))}
                                        </td>
                                      </tr>
                                    );
                                  },
                                );
                              })()}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* add baggage modal start */}

              {addBaggageModal && (
                <div
                  className="inkmlkjsoidr modal fade show d-block"
                  style={{
                    background: "rgba(0,0,0,.6)",
                    zIndex: 99999,
                  }}
                >
                  <div className={`modal-dialog modal-lg modal-dialog-centered ${(Object.keys(selectedSSR).length > 0) ? "" : "modal-baggage-hide"}`}>
                    <div className="modal-content">
                      <div className="modal-header py-2">
                        <h5 className="modal-title">Add Extra Baggage</h5>

                        <button
                          className="btn-close"
                          onClick={() => setAddBaggageModal(false)}
                        />
                      </div>

                      <div className="modal-body add-extra-baggage pt-1">
                        <div className="row">
                          <div className={(Object.keys(selectedSSR).length > 0) ? "col-lg-7" : "col-lg-12"}>
                            <div className="ucbhsjudhfsdf">
                              {/* ========================================= */}
                              {/* PASSENGER SELECTION */}
                              {/* ========================================= */}

                              <div className="mb-2">
                                <h6 className="hgadsdzxeww mb-3">Select Passenger</h6>

                                <div className="row g-2">
                                  {baggagePassengers.map((passenger) => (
                                    <div className="col-md-4" key={passenger.key}>
                                      <button
                                        type="button"
                                        className={`w-100 text-start border rounded p-2 d-flex gap-2 ${selectedPassenger?.key === passenger.key
                                          ? "border-primary bg-light"
                                          : ""
                                          }`}
                                        onClick={() => setSelectedPassenger(passenger)}
                                      >
                                        <input type="radio" checked={selectedPassenger?.key === passenger.key} className="form-check-input" />

                                        <div className="dojafsdf">
                                          <div className="fw-semibold">{passenger.name}</div>

                                          <small className="text-muted">
                                            {passenger.label}
                                          </small>
                                        </div>
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* ========================================= */}
                              {/* BAGGAGE LIST */}
                              {/* ========================================= */}

                              {!selectedPassenger ? (
                                <div className="text-center py-4 text-muted">
                                  Please select a passenger to add baggage.
                                </div>
                              ) : baggageList.length > 0 ? (
                                <div className="list-group">
                                  {baggageList.map((bag, index) => {
                                    const passengerKey = selectedPassenger.key;
                                    const baggageKey = bag.SSR_Key;
                                    const selectedBag =
                                      selectedSSR?.[passengerKey]?.[baggageKey];
                                    const quantity = selectedBag?.quantity || 0;
                                    return (
                                      <div
                                        key={index}
                                        className="d-flex justify-content-between align-items-center gap-4 border rounded p-3 mb-3"
                                      >
                                        {/* BAGGAGE INFORMATION */}

                                        <div className="dnnmakwrr d-flex align-items-center">
                                          <i
                                            className="bi bi-backpack2 me-3"
                                            style={{
                                              fontSize: "28px",
                                              color: "#666",
                                            }}
                                          />

                                          <div>
                                            <h6 className="mb-1">
                                              {bag.SSR_TypeDesc?.replace(
                                                "Prepaid Excess Baggage",
                                                "Additional Baggage",
                                              ).replace(/(\d+)\s*kg/i, "$1 KG")}
                                            </h6>

                                            <small className="text-muted">
                                              {bag.Currency_Code}
                                            </small>
                                          </div>
                                        </div>

                                        {/* PRICE + QUANTITY */}

                                        <div className="ajidbajoijmdd d-flex align-items-center">
                                          <h5 className="me-3 mb-0">
                                            ₹{Number(bag.Total_Amount).toLocaleString()}
                                          </h5>

                                          {quantity > 0 ? (
                                            <div
                                              className="d-flex align-items-center border rounded"
                                              style={{ width: "130px" }}
                                            >
                                              <button
                                                type="button"
                                                className="btn btn-remove-bag p-2 flex-fill"
                                                onClick={() => handleRemoveSSR(bag)}
                                              >
                                                <i className="bi bi-dash-lg"></i>
                                              </button>

                                              <span className="idajsjiw flex-fill text-center">
                                                {quantity}
                                              </span>

                                              <button
                                                type="button"
                                                className="btn btn-add-bag p-2 flex-fill"
                                                onClick={() => handleIncreaseSSR(bag)}
                                              >
                                                <i className="bi bi-plus-lg"></i>
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              style={{ width: "5rem" }}
                                              type="button"
                                              className="btn btn-tour px-3 py-1"
                                              onClick={() => handleSelectSSR(bag)}
                                            >
                                              Add
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="text-center py-4">No baggage available.</div>
                              )}
                            </div>
                          </div>

                          <div className={`col-lg-5 bxfgsxdgcdb ${(Object.keys(selectedSSR).length > 0) ? "selected-baggage-show" : "selected-baggage-show selected-baggage-hide"}`}>
                            {Object.keys(selectedSSR).length > 0 && (
                              <div className="bg-light d-flex flex-column justify-content-between">
                                <div className="idonisnfinsdf flex-fill">
                                  <p className="mb-2 hgadsdzxeww">Selected Baggage</p>

                                  <div className="duihskfnisdf">
                                    {Object.entries(selectedSSR).map(
                                      ([passengerKey, baggage]) => {
                                        const passenger = baggagePassengers.find(
                                          (p) => p.key === passengerKey,
                                        );

                                        return (
                                          <div key={passengerKey} className="nmdkjimnfnsdf pb-2 mb-3">
                                            <div className="fw-semibold">
                                              {passenger?.name || passengerKey}
                                            </div>

                                            {Object.values(baggage).map((item) => (
                                              <div
                                                key={item.SSR_Key}
                                                className="idnmsihfsdf d-flex justify-content-between align-items-center gap-2 mb-2"
                                              >
                                                <span className="text-muted">
                                                  {item.SSR_TypeName} × {item.quantity}
                                                </span>

                                                <span className="duiewnrme-divider"></span>

                                                <span>
                                                  ₹
                                                  {(
                                                    Number(item.Total_Amount) *
                                                    Number(item.quantity)
                                                  ).toLocaleString()}
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        );
                                      },
                                    )}
                                  </div>
                                </div>

                                <div className="doinsdoifjhosdf d-flex flex-column justify-content-between pt-2">
                                  {/* TOTAL */}

                                  <div className="donsdifnsmdfs d-flex align-items-center justify-content-between mb-4">
                                    <p className="hgadsdzxeww mb-0">Added to fare</p>

                                    <h3 className="sxvdgzzdss mb-0">
                                      ₹
                                      {Object.values(selectedSSR)
                                        .flatMap((baggage) => Object.values(baggage))
                                        .reduce(
                                          (sum, item) =>
                                            sum +
                                            Number(item.Total_Amount || 0) *
                                            Number(item.quantity || 0),
                                          0,
                                        )
                                        .toLocaleString()}
                                    </h3>
                                  </div>

                                  {/* DONE */}

                                  <button
                                    type="button"
                                    className="btn btn-tour px-4"
                                    onClick={() => {
                                      console.log("SELECTED BAGGAGE:", selectedSSR);

                                      setAddBaggageModal(false);
                                    }}
                                  >
                                    DONE
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =========================================================
                    SEAT RECOMMENDATION MODAL
                ========================================================= */}

              {showSeatRecommendationModal && (
                <>
                  {/* Overlay */}
                  <div
                    className="seat-recommendation-overlay"
                    onClick={handleSeatSkip}
                  ></div>

                  {/* Modal */}
                  <div className="seat-recommendation-modal">

                    {/* TOP SKIP */}
                    <button
                      type="button"
                      className="seat-recommendation-skip"
                      onClick={handleSeatSkip}
                    >
                      Skip
                    </button>

                    {/* ICON */}
                    <div className="seat-recommendation-icon">
                      <img
                        src="/images/seatda.png"
                        alt="Seat"
                      />
                    </div>

                    {/* TITLE */}
                    <h5>
                      We have chosen the best seat specially for you
                    </h5>

                    {/* ROUTE */}
                    <div className="seat-route">
                      {segment?.Origin_City?.replace(
                        /\s*\(.*?\)/g,
                        "",
                      )}

                      {" ✈ "}

                      {segment?.Destination_City?.replace(
                        /\s*\(.*?\)/g,
                        "",
                      )}
                    </div>

                    {seatRecommendationError && (
                      <div
                        className="alert alert-warning mt-3 mb-3"
                        role="alert"
                      >
                        <div className="d-flex align-items-start gap-2">

                          <i className="bi bi-exclamation-triangle-fill"></i>

                          <div>
                            {seatRecommendationError}
                          </div>

                        </div>
                      </div>
                    )}

                    {/* RECOMMENDED SEAT */}

                    {assignedRecommendedSeats.length > 0 ? (
                      <div className="recommended-seat-list">

                        {assignedRecommendedSeats.map(
                          (seat) => (
                            <div
                              className="recommended-seat-box"
                              key={`${seat?.SSR_TypeName}-${seat?.paxId}`}
                            >

                              <div className="recommended-seat-name">

                                <strong>
                                  {seat?.passengerType}{" "}
                                  {seat?.paxId}

                                </strong>

                                <span>
                                  Seat{" "}
                                  {seat?.SSR_TypeName}

                                  {" "}

                                  (
                                  {seat?.SSR_TypeDesc ||
                                    "SEAT"}
                                  )
                                </span>

                              </div>

                              <div className="recommended-seat-price">
                                ₹{" "}
                                {Number(
                                  seat?.Total_Amount ||
                                  0
                                )}
                              </div>

                            </div>
                          )
                        )}

                      </div>
                    ) : (
                      <div className="alert alert-warning mt-3">
                        No compatible recommended seat
                        is available.
                      </div>
                    )}

                    {/* BUTTONS */}
                    <div className="seat-recommendation-buttons">

                      {/* LET ME CHOOSE */}
                      <button
                        type="button"
                        className="btn btn-outline-primary rounded-pill"
                        onClick={handleChooseSeat}
                      >
                        Let Me Choose
                      </button>

                      {/* ACCEPT */}
                      <button
                        type="button"
                        className="btn btn-primary rounded-pill"
                        disabled={
                          assignedRecommendedSeats.length ===
                          0
                        }
                        onClick={() =>
                          handleAcceptRecommendedSeat(
                            assignedRecommendedSeats
                          )
                        }
                      >
                        Yes, I Like It
                      </button>

                    </div>

                    {/* SKIP */}
                    <button
                      type="button"
                      className="skip-seat-bottom"
                      onClick={handleSeatSkip}
                    >
                      Skip Seat Selection
                    </button>

                  </div>
                </>
              )}

              {/* add baggage modal end */}

              {/* all coupon modal start */}

              <div
                className={`${allCouponModal ? "all-coupon-modal-backdrop" : "all-coupon-modal-backdrop all-coupon-modal-backdrop-hide"} position-fixed w-100 h-100 top-0 start-0 bottom-0 end-0`}
              ></div>

              <div
                className={`${allCouponModal ? "all-coupon-modal" : "all-coupon-modal all-coupon-modal-hide"} d-flex flex-column bg-white top-0 bottom-0 px-4 py-3 position-fixed`}
              >
                <div className="all-coupon-modal-header d-flex align-items-center justify-content-between">
                  <h5 className="mb-0">
                    <b>All Coupons</b>
                  </h5>

                  <i onClick={handleAllModalToggle} className="fa-solid fa-xmark"></i>
                </div>

                <div className="all-coupon-modal-body">
                  <div className="mt-3">

                    {/* ============================= */}
                    {/* COUPON INPUT */}
                    {/* ============================= */}

                    <div className="deiwhrwerwer position-relative mb-3">
                      <div className="position-relative">

                        <input
                          type="text"
                          className="form-control pe-5"
                          placeholder="Enter coupon code"
                          value={couponInput}
                          onChange={(e) => {
                            setCouponInput(e.target.value.toUpperCase());
                            setCouponError("");
                          }}
                        />

                        <button
                          type="button"
                          onClick={
                            selectedCoupon
                              ? handleRemoveCoupon
                              : handleApplyCoupon
                          }
                          className={
                            selectedCoupon
                              ? "btn remove-coupon-btn position-absolute"
                              : "btn position-absolute"
                          }
                        >
                          {selectedCoupon ? "Remove" : "Apply"}
                        </button>

                      </div>

                      {/* ============================= */}
                      {/* SUCCESS MESSAGE */}
                      {/* ============================= */}

                      {selectedCoupon && (
                        <p className="copn-msge my-2">
                          Congratulations! Instant Discount of ₹
                          {couponDiscount.toLocaleString("en-IN")}
                          {" "}has been applied successfully.
                        </p>
                      )}

                      {/* ============================= */}
                      {/* ERROR MESSAGE */}
                      {/* ============================= */}

                      {couponError && (
                        <div
                          className="alert alert-danger py-2 px-3 mt-2 mb-0"
                          role="alert"
                        >
                          {couponError}
                        </div>
                      )}
                    </div>


                    {/* ============================= */}
                    {/* AVAILABLE COUPONS */}
                    {/* ============================= */}

                    <div className="deiwhrwerwer hjiejfriwejrwer pe-2">

                      {couponCode && couponCode.length > 0 ? (

                        couponCode.map((coupon) => {

                          const minimumAmount = Number(
                            coupon.min_order_amount || 0
                          );

                          const couponValue = Number(
                            coupon.value || 0
                          );

                          const isSelected =
                            selectedCoupon?.id === coupon.id;

                          const isMinimumAmountSatisfied =
                            totallAmountt >= minimumAmount;

                          return (
                            <label
                              htmlFor={`coupon-${coupon.id}`}
                              className={`coupon-card ${isSelected
                                ? "coupon-card-selected"
                                : ""
                                } ${!isMinimumAmountSatisfied
                                  ? "coupon-card-disabled"
                                  : ""
                                }`}
                              key={coupon.id}
                              style={{
                                cursor: isMinimumAmountSatisfied
                                  ? "pointer"
                                  : "not-allowed",
                                opacity: isMinimumAmountSatisfied
                                  ? 1
                                  : 0.6,
                              }}
                            >

                              <input
                                type="radio"
                                checked={isSelected}
                                onChange={() => {
                                  if (isMinimumAmountSatisfied) {
                                    handleSelectedModal(coupon.code);
                                  }
                                }}
                                name="coupon"
                                id={`coupon-${coupon.id}`}
                                className="d-none position-absolute"
                                disabled={!isMinimumAmountSatisfied}
                              />

                              {/* ============================= */}
                              {/* COUPON HEADER */}
                              {/* ============================= */}

                              <div className="coupon-top d-flex align-items-center justify-content-between mb-1">

                                <div className="dagsjrsfwertt d-flex align-items-center gap-2 px-2 py-1">

                                  <img
                                    src="/images/discount.png"
                                    className="coupon-icon"
                                    alt="Discount"
                                  />

                                  <strong className="frgrfg5559">
                                    {coupon.code}
                                  </strong>

                                </div>

                                <span className="discount">

                                  {coupon.type === "fixed"
                                    ? `₹${couponValue.toLocaleString(
                                      "en-IN"
                                    )} off`
                                    : `${couponValue}% off`}

                                </span>

                              </div>


                              {/* ============================= */}
                              {/* COUPON DESCRIPTION */}
                              {/* ============================= */}

                              <p
                                className="desc mb-0"
                                style={{
                                  whiteSpace: "pre-line",
                                }}
                              >
                                {coupon.coupon_description}
                              </p>


                              {/* ============================= */}
                              {/* MINIMUM ORDER */}
                              {/* ============================= */}

                              <small className="text-muted d-block mt-2">

                                Min. booking amount: ₹
                                {minimumAmount.toLocaleString(
                                  "en-IN"
                                )}

                              </small>


                              {/* ============================= */}
                              {/* NOT ELIGIBLE MESSAGE */}
                              {/* ============================= */}

                              {!isMinimumAmountSatisfied && (
                                <small className="text-danger d-block mt-1">

                                  Add ₹
                                  {(
                                    minimumAmount -
                                    totallAmountt
                                  ).toLocaleString("en-IN")}

                                  {" "}more to use this coupon.

                                </small>
                              )}

                            </label>
                          );
                        })

                      ) : (

                        <div className="text-center py-4">

                          <p className="text-muted mb-0">
                            No coupons available
                          </p>

                        </div>

                      )}

                    </div>

                  </div>
                </div>
              </div>

              {/* all coupon modal end */}
            </>

            {/* {(current === 1 || current === 2 || current === 3) && (
              <div className="row">
                <div className="col-9">
                  <div className="bs-actions">
                    <button className="bs-btn bs-prev" onClick={prev} disabled={current === 0}>Prev</button>

                    <button className="bs-btn btn-tour" onClick={next}>
                      {current === steps.length - 1 ? "Pay Now" : "Next"}
                    </button>
                  </div>
                </div>
              </div>
            )}             */}
          </div>
          
        </div>
      </div>

      <div className={`insurance-benefits-modal-backdrop ${insuranceBenefitsModal ? "" : "insurance-benefits-modal-backdrop-hide"} position-fixed top-0 start-0 w-100 h-100`}></div>

      <div className={`insurance-benefits-modal ${insuranceBenefitsModal ? "" : "insurance-benefits-modal-hide"} bg-white rounded-2 position-fixed top-50 start-50 translate-middle pt-2 pb-4`}>
        <i onClick={() => setInsuranceBenefitsModal(false)} className="fa-solid position-absolute fa-xmark"></i>

        <div className="ibm-header p-3">
          <h4 className="mb-0">Trip Secure Benefits</h4>
        </div>

        <div className="ibm-list d-flex flex-column gap-2 p-3 pt-1">
          {insurancePlans.map((plan) => (
            plan.coverages || []).map((coverage, i) => (
              <div className="asego-coverage-item p-2" key={i}>
                <i className="fa-solid fa-circle-check"></i>

                <div className="idnsnffsfdsf">                    
                  <span>
                    ₹ {Number(coverage.maxAmount || 0).toLocaleString("en-IN")}
                  </span>

                  <p className="mb-0">{coverage.name}</p>
                </div>                                                    
              </div>
            )
          ))}          
        </div>
      </div>
    </>
  );
};
