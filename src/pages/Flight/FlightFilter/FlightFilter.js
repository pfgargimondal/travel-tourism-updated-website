import { FollowUsInstagram } from "../../../component/FollowUsInstagram/FollowUsInstagram";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import { Slider } from "@mui/material";
import { driver } from "driver.js";

import http from "../../../http";
import Loader from "../../../component/Loader/Loader";
import { useFlightFilters } from "../../../context/FlightFilterContext";

import "./FlightFilter.css";
import "driver.js/dist/driver.css";
// Swiper styles
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { useAuth } from "../../../context/AuthContext";
import { RoundTripFareModal } from "./Components/RoundTripFareModal";
import { RoundTripDiscountFareModal } from "./Components/RoundTripDiscountFareModal";

const getAdultFare = (flight) =>
  flight?.Fares?.flatMap((fare) => fare?.FareDetails || []).find(
    (detail) => Number(detail?.PAX_Type) === 0,
  );

const getFlightPrice = (flight) =>
  Number(getAdultFare(flight)?.Total_Amount || 0);

const isFlightRefundable = (flight) =>
  flight?.Fares?.some((fare) =>
    fare?.FareDetails?.some(
      (d) =>
        Number(d?.PAX_Type) === 0 &&
        (d?.Refundable === true ||
          d?.Refundable === "true" ||
          d?.Refundable === 1),
    ),
  );

// one-way item => [item], round-trip item => [onward, return]
const getLegs = (item) =>
  item?.isRoundTrip
    ? [item.onwardFlight, item.returnFlight].filter(Boolean)
    : [item];

const getAirlineCode = (leg) =>
  leg?.Airline_Code || leg?.Segments?.[0]?.Airline_Code;

const getItemPrice = (item) =>
  getLegs(item).reduce((sum, leg) => sum + getFlightPrice(leg), 0);

const parseFlightDateTime = (dateTime) => {
  if (!dateTime) return null;
  const [datePart, timePart] = dateTime.split(" ");
  if (!datePart || !timePart) return null;
  const [month, day, year] = datePart.split("/").map(Number);
  const [hours, minutes] = timePart.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes).getTime();
};

const getLegDurationMinutes = (leg) =>
  (leg?.Segments || []).reduce((total, s) => {
    if (!s?.Duration) return total;
    const [h, m] = s.Duration.split(":").map(Number);
    return total + h * 60 + m;
  }, 0);

const getItemDuration = (item) =>
  getLegs(item).reduce((sum, leg) => sum + getLegDurationMinutes(leg), 0);

const isSameDate = (dateTimeStr, targetDate) => {
  if (!dateTimeStr || !targetDate) return true;
  const [month, day, year] = dateTimeStr.split(" ")[0].split("/").map(Number);
  const t = new Date(targetDate);
  return (
    month === t.getMonth() + 1 &&
    day === t.getDate() &&
    year === t.getFullYear()
  );
};

const legPassesFilters = (leg, filters) => {
  const segments = leg?.Segments || [];
  if (!segments.length) return false;
  const stopCount = segments.length - 1;

  if (
    filters.stops.length > 0 &&
    !filters.stops.some(
      (s) =>
        (s === "NON_STOP" && stopCount === 0) ||
        (s === "1_CHANGE" && stopCount === 1),
    )
  )
    return false;

  if (filters.farePolicy.length > 0) {
    const refundable = !!isFlightRefundable(leg);
    const ok = filters.farePolicy.some((p) =>
      p === "REFUNDABLE"
        ? refundable
        : p === "NON_REFUNDABLE"
          ? !refundable
          : false,
    );
    if (!ok) return false;
  }

  if (
    filters.airlines.length > 0 &&
    !filters.airlines.includes(getAirlineCode(leg))
  )
    return false;

  if (filters.others.includes("SAME_DAY_ARRIVAL") && !isSameDayArrival(leg))
    return false;

  return true;
};

const normalizeFlightNo = (v) => String(v ?? "").replace(/\s+/g, "").toUpperCase();

// matches "6E2345", "6E 2345", "2345" against any segment of the leg
const legMatchesPlaneNumber = (leg, query) => {
  const q = normalizeFlightNo(query);
  if (!q) return true;

  return (leg?.Segments || []).some((s) => {
    const number = normalizeFlightNo(s?.Flight_Number);
    const full = normalizeFlightNo(s?.Airline_Code) + number;
    return number.includes(q) || full.includes(q);
  });
};

const itemPassesFilters = (item, filters) => {
  const legs = getLegs(item);
  if (!legs.length) return false;

  // plane number: matches if ANY leg (onward or return) has this flight number
  if (
    filters.planeNumber &&
    !legs.some((leg) => legMatchesPlaneNumber(leg, filters.planeNumber))
  )
    return false;
    
  // stops, refundable, airline, same-day: every leg must pass
  if (!legs.every((leg) => legPassesFilters(leg, filters))) return false;

  // price: total of all legs
  const price = getItemPrice(item);
  if (price < filters.priceRange[0] || price > filters.priceRange[1])
    return false;

  // times and date: onward leg
  const segs = legs[0].Segments;
  const first = segs[0];
  const last = segs[segs.length - 1];

  if (
    !matchesTimeSlot(
      getTimeInMinutes(first.Departure_DateTime),
      filters.departureTime,
    )
  )
    return false;
  if (
    !matchesTimeSlot(
      getTimeInMinutes(last.Arrival_DateTime),
      filters.arrivalTime,
    )
  )
    return false;
  if (
    filters.selectedDate &&
    !isSameDate(first.Departure_DateTime, filters.selectedDate)
  )
    return false;

  return true;
};

const getTimeInMinutes = (dateTime) => {
  if (!dateTime) return null;

  const timePart = dateTime.split(" ")[1];

  if (!timePart) return null;

  const [hours, minutes] = timePart.split(":").map(Number);

  return hours * 60 + minutes;
};

const matchesTimeSlot = (minutes, selectedSlots) => {
  // No time filter selected = allow everything
  if (selectedSlots.length === 0) {
    return true;
  }

  if (minutes === null) {
    return false;
  }

  return selectedSlots.some((slot) => {
    switch (slot) {
      case "BEFORE_6AM":
        return minutes < 6 * 60;

      case "6AM_12PM":
        return minutes >= 6 * 60 && minutes < 12 * 60;

      case "12PM_6PM":
        return minutes >= 12 * 60 && minutes < 18 * 60;

      case "AFTER_6PM":
        return minutes >= 18 * 60;

      default:
        return false;
    }
  });
};

// const getAdultFare = (flight) => {
//   return flight?.Fares?.flatMap(
//     (fare) => fare?.FareDetails || []
//   ).find((detail) => detail?.PAX_Type === 0);
// };

// const getFlightPrice = (flight) => {
//   const adultFare = getAdultFare(flight);

//   return Number(adultFare?.Total_Amount || 0);
// };

// const isFlightRefundable = (flight) => {
//   return flight?.Fares?.some((fare) =>
//     fare?.FareDetails?.some(
//       (detail) =>
//         detail?.PAX_Type === 0 &&
//         detail?.Refundable === true
//     )
//   );
// };

const isSameDayArrival = (flight) => {
  const firstSegment = flight?.Segments?.[0];

  const lastSegment = flight?.Segments?.[flight?.Segments?.length - 1];

  if (!firstSegment || !lastSegment) {
    return false;
  }

  const departureDate = firstSegment.Departure_DateTime?.split(" ")[0];

  const arrivalDate = lastSegment.Arrival_DateTime?.split(" ")[0];

  return departureDate === arrivalDate;
};

export const FlightFilter = () => {
  const [searchParams] = useSearchParams();
  const { isLoggedIn, setLoginRegModal } = useAuth();
  const [flightList, setFlightsList] = useState([]);
  const [searchKey, setSearchKey] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showFareModal, setShowFareModal] = useState(false);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [fareApiData, setFareApiData] = useState({});
  const [airportList, setAirportList] = useState([]);
  const [fareRules, setFareRules] = useState(null);
  const [flightFilterResToggle, setFlightFilterResToggle] = useState(false);
  const [resFilterToggle, setResFilterToggle] = useState(false);
  const [onwardFlights, setOnwardFlights] = useState([]);
  const [returnFlights, setReturnFlights] = useState([]);
  const [selectedFare, setSelectedFare] = useState(null);
  // eslint-disable-next-line
  const [value, setValue] = useState([6115, 43746]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [expandedFilters, setExpandedFilters] = useState({
    view: true,
    stops: true,
    farePolicy: true,
    priceRange: true,
    departureTime: true,
    arrivalTime: true,
    airlines: true,
    others: true,
    date: true,
    planeNumber: true
  });
  const [planeInput, setPlaneInput] = useState("");
  const [resRoundTripReturn, setResRoundTripReturn] = useState({
    startTrip: true,
    returnTrip: false
  });

  const toggleResRoundTripReturn = (trip) => {
    if (window.innerWidth <= 991) {
      setResRoundTripReturn((prev) => ({
        ...prev,
        [trip]: !prev[trip]
      }));
    }
  };
  
  const [planeSearch, setPlaneSearch] = useState("");

  const toggleFilter = (filter) => {
    setExpandedFilters((prev) => ({
      ...prev,
      [filter]: !prev[filter]
    }));
  };

  const isRoundTrip = onwardFlights.length > 0 && returnFlights.length > 0;

  const allFlights = useMemo(
    () => (isRoundTrip ? [...onwardFlights, ...returnFlights] : flightList),
    [isRoundTrip, onwardFlights, returnFlights, flightList],
  );

  const {
    filters,
    // setFilters,
    // updateFilter,
    resetFilters,
    toggleStop,
    toggleFarePolicy,
    setPriceRange,
    toggleDepartureTime,
    toggleArrivalTime,
    toggleAirline,
    toggleOtherFilter,
    setSelectedDate,
  } = useFlightFilters();

  const activeFilters = useMemo(
    () => ({ ...filters, planeNumber: planeSearch }),
    [filters, planeSearch]
  );

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        // clicking the same column again flips direction
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      // clicking a new column defaults to ascending
      return { key, direction: "asc" };
    });
  };

  // const allFlights = flightList; // flat array: one-way flights or round-trip combos

  // const filteredFlights = useMemo(() => {
  //   const dir = sortConfig.direction === "asc" ? 1 : -1;

  //   return allFlights
  //     .filter((item) => itemPassesFilters(item, filters))
  //     .sort((a, b) => {
  //       switch (sortConfig.key) {
  //         case "Airline":
  //           return (
  //             (a.Segments?.[0]?.Airline_Name || "").localeCompare(
  //               b.Segments?.[0]?.Airline_Name || "",
  //             ) * dir
  //           );
  //         case "Departure":
  //           return (
  //             ((parseFlightDateTime(a.Segments?.[0]?.Departure_DateTime) ?? 0) -
  //               (parseFlightDateTime(b.Segments?.[0]?.Departure_DateTime) ??
  //                 0)) *
  //             dir
  //           );
  //         case "Arrival": {
  //           const la = a.Segments[a.Segments.length - 1];
  //           const lb = b.Segments[b.Segments.length - 1];
  //           return (
  //             ((parseFlightDateTime(la?.Arrival_DateTime) ?? 0) -
  //               (parseFlightDateTime(lb?.Arrival_DateTime) ?? 0)) *
  //             dir
  //           );
  //         }
  //         case "Duration":
  //           return (getItemDuration(a) - getItemDuration(b)) * dir;
  //         case "Price":
  //           return (getItemPrice(a) - getItemPrice(b)) * dir;
  //         default:
  //           return getItemPrice(a) - getItemPrice(b); // cheapest first
  //       }
  //     });
  // }, [allFlights, filters, sortConfig]);

  const sortFlights = (list, sortConfig) => {
    const dir = sortConfig.direction === "asc" ? 1 : -1;

    return [...list].sort((a, b) => {
      switch (sortConfig.key) {
        case "Airline":
          return (
            (a.Segments?.[0]?.Airline_Name || "").localeCompare(
              b.Segments?.[0]?.Airline_Name || "",
            ) * dir
          );
        case "Departure":
          return (
            ((parseFlightDateTime(a.Segments?.[0]?.Departure_DateTime) ?? 0) -
              (parseFlightDateTime(b.Segments?.[0]?.Departure_DateTime) ?? 0)) *
            dir
          );
        case "Arrival": {
          const la = a.Segments?.[a.Segments.length - 1];
          const lb = b.Segments?.[b.Segments.length - 1];
          return (
            ((parseFlightDateTime(la?.Arrival_DateTime) ?? 0) -
              (parseFlightDateTime(lb?.Arrival_DateTime) ?? 0)) *
            dir
          );
        }
        case "Duration":
          return (getItemDuration(a) - getItemDuration(b)) * dir;
        case "Price":
          return (getItemPrice(a) - getItemPrice(b)) * dir;
        default:
          return getItemPrice(a) - getItemPrice(b); // cheapest first
      }
    });
  };

  const applyFilters = useCallback(
    (flights, filters, sortConfig, options = {}) => {
      const { ignoreDate = false } = options;

      const updatedFilters = ignoreDate
        ? { ...filters, selectedDate: null }
        : filters;

      const filteredList = flights.filter((item) =>
        itemPassesFilters(item, updatedFilters)
      );

      return sortFlights(filteredList, sortConfig);
    },
    []
  );

  const filteredFlights = useMemo(
    () => applyFilters(flightList, activeFilters, sortConfig),
    [flightList, activeFilters, sortConfig, applyFilters]
  );

  const filteredOnwardFlights = useMemo(
    () => applyFilters(onwardFlights, activeFilters, sortConfig),
    [onwardFlights, activeFilters, sortConfig, applyFilters]
  );

  const filteredReturnFlights = useMemo(
    () =>
      applyFilters(returnFlights, activeFilters, sortConfig, {
        ignoreDate: true,
      }),
    [returnFlights, activeFilters, sortConfig, applyFilters]
  );

  useEffect(() => {
    if (loading || !isRoundTrip || window.innerWidth <= 991) return;

    try {
      if (localStorage.getItem("flight-selection-view-tour")) return;
    } catch (e) {
      console.log(e.message);
    }

    let tour = null;
    let leaving = false; // true when the page is unmounting, not when the user finishes

    const timer = setTimeout(() => {
      tour = driver({
        showProgress: true,
        overlayColor: "#000000",
        overlayOpacity: 0.8,
        stagePadding: 8,
        stageRadius: 10,
        allowClose: false,
        showButtons: ["next", "previous"],
        nextBtnText: "Next",
        prevBtnText: "Back",
        doneBtnText: "Got it",
        disableActiveInteraction: true,
        onPopoverRender: (popover) => {
          // the popover element is reused between steps, so only add the button once
          if (popover.wrapper.querySelector(".tour-close-btn")) return;

          const closeBtn = document.createElement("button");
          closeBtn.type = "button";
          closeBtn.className = "tour-close-btn";
          closeBtn.setAttribute("aria-label", "Close tour");
          closeBtn.innerHTML = "&times;";
          closeBtn.addEventListener("click", () => tour.destroy());
          popover.wrapper.appendChild(closeBtn);
        },
        onDestroyed: () => {
          // only mark as seen if the user closed it or finished, not when we leave the page
          if (leaving) return;
          try {
            localStorage.setItem("flight-selection-view-tour", "1");
          } catch (e) {
            console.log(e.message);
          }
        },
        steps: [
          {
            element: '[data-tour="view-section"]',
            popover: {
              title: "Choose how to view flights",
              description:
                "Switch between picking onward and return flights separately, or seeing them as ready-made pairs.",
              side: "right",
              align: "start",
            },
          },
          {
            element: '[data-tour="view-individual"]',
            popover: {
              title: "Individual Flights",
              description: "Pick your onward and return flights one by one.",
              side: "right",
            },
          },
          {
            element: '[data-tour="view-combined"]',
            popover: {
              title: "Combined Flights",
              description: "See onward and return flights bundled with one total price.",
              side: "right",
            },
          },
        ],
      });

      tour.drive();
    }, 600);

    return () => {
      leaving = true;
      clearTimeout(timer);
      if (tour) {
        tour.destroy(); // removes the overlay and popover from the page
        tour = null;
      }
    };
  }, [loading, isRoundTrip]);

  useEffect(() => {
    if (filteredOnwardFlights.length > 0) {
      setSelectedOnwardFlight((prev) =>
        filteredOnwardFlights.some(
          (flight) => flight.Flight_Id === prev?.Flight_Id
        )
          ? prev
          : filteredOnwardFlights[0]
      );
    } else {
      setSelectedOnwardFlight(null);
    }
  }, [filteredOnwardFlights]);

  useEffect(() => {
    if (filteredReturnFlights.length > 0) {
      setSelectedReturnFlight((prev) =>
        filteredReturnFlights.some(
          (flight) => flight.Flight_Id === prev?.Flight_Id
        )
          ? prev
          : filteredReturnFlights[0]
      );
    } else {
      setSelectedReturnFlight(null);
    }
  }, [filteredReturnFlights]);

  const availableAirlines = useMemo(() => {
    const map = {};
    allFlights.forEach((item) => {
      const seen = new Set();
      getLegs(item).forEach((leg) => {
        const code = getAirlineCode(leg);
        if (!code || seen.has(code)) return;
        seen.add(code);
        if (!map[code]) {
          map[code] = {
            code,
            name: leg?.Segments?.[0]?.Airline_Name || code,
            count: 0,
          };
        }
        map[code].count += 1;
      });
    });
    return Object.values(map);
  }, [allFlights]);

  // const parseFlightDateTime = (dateTime) => {
  //   if (!dateTime) return null;

  //   const [datePart, timePart] = dateTime.split(" ");
  //   if (!datePart || !timePart) return null;

  //   const [month, day, year] = datePart.split("/").map(Number);
  //   const [hours, minutes] = timePart.split(":").map(Number);

  //   // returns a real millisecond timestamp, not just minutes-in-day
  //   return new Date(year, month - 1, day, hours, minutes).getTime();
  // };

  // const getTotalDurationMinutes = (flight) => {
  //   const segments = flight?.Segments || [];

  //   return segments.reduce((total, segment) => {
  //     if (!segment?.Duration) return total;

  //     const [hours, minutes] = segment.Duration.split(":").map(Number);
  //     return total + (hours * 60 + minutes);
  //   }, 0);
  // };

  // const isSameDate = (dateTimeStr, targetDate) => {
  //   if (!dateTimeStr || !targetDate) return true; // no date selected = don't filter anything out

  //   const datePart = dateTimeStr.split(" ")[0]; // "MM/DD/YYYY"
  //   const [month, day, year] = datePart.split("/").map(Number);

  //   const target = new Date(targetDate);

  //   return (
  //     month === target.getMonth() + 1 &&
  //     day === target.getDate() &&
  //     year === target.getFullYear()
  //   );
  // };

  // const filteredFlights = useMemo(() => {

  //   const result = allFlights.filter((flight) => {
  //     const segments = flight?.Segments || [];

  //     if (!segments.length) {
  //       return false;
  //     }

  //     const firstSegment = segments[0];

  //     const lastSegment = segments[segments.length - 1];

  //     /*
  //     ==========================================
  //     1. STOPS
  //     ==========================================
  //     */

  //     const stopCount = Math.max(segments.length - 1, 0);

  //     const stopMatches =
  //       filters.stops.length === 0 ||
  //       filters.stops.some((stop) => {
  //         switch (stop) {
  //           case "NON_STOP":
  //             return stopCount === 0;

  //           case "1_CHANGE":
  //             return stopCount === 1;

  //           default:
  //             return false;
  //         }
  //       });

  //     if (!stopMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     2. FARE POLICY
  //     ==========================================
  //     */

  //     const farePolicyMatches =
  //       filters.farePolicy.length === 0 ||
  //       filters.farePolicy.some((policy) => {
  //         if (policy === "REFUNDABLE") {
  //           return isFlightRefundable(flight);
  //         }

  //         if (policy === "NON_REFUNDABLE") {
  //           return !isFlightRefundable(flight);
  //         }

  //         return false;
  //       });

  //     if (!farePolicyMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     3. PRICE RANGE
  //     ==========================================
  //     */

  //     const price = getFlightPrice(flight);

  //     // console.log(price, 'pricepricepricepriceprice');
  //     // console.log(filters, 'filtersfiltersfiltersfiltersfilters');

  //     const priceMatches =
  //       price >= filters.priceRange[0] &&
  //       price <= filters.priceRange[1];

  //     if (!priceMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     4. DEPARTURE TIME
  //     ==========================================
  //     */

  //     const departureMinutes = getTimeInMinutes(
  //       firstSegment.Departure_DateTime
  //     );

  //     const departureMatches = matchesTimeSlot(
  //       departureMinutes,
  //       filters.departureTime
  //     );

  //     if (!departureMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     5. ARRIVAL TIME
  //     ==========================================
  //     */

  //     const arrivalMinutes = getTimeInMinutes(
  //       lastSegment.Arrival_DateTime
  //     );

  //     const arrivalMatches = matchesTimeSlot(
  //       arrivalMinutes,
  //       filters.arrivalTime
  //     );

  //     if (!arrivalMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     6. OTHER FILTERS
  //     ==========================================
  //     */

  //     const othersMatch =
  //       filters.others.length === 0 ||
  //       filters.others.every((option) => {
  //         switch (option) {
  //           case "SAME_DAY_ARRIVAL":
  //             return isSameDayArrival(flight);

  //           default:
  //             return true;
  //         }
  //       });

  //     if (!othersMatch) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     7. AIRLINES
  //     ==========================================
  //     */

  //     const airlineMatches =
  //       filters.airlines.length === 0 ||
  //       filters.airlines.includes(flight.Airline_Code);

  //     if (!airlineMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     8. SELECTED DATE
  //     ==========================================
  //     */

  //     const dateMatches =
  //       !filters.selectedDate ||
  //       isSameDate(firstSegment.Departure_DateTime, filters.selectedDate);

  //     if (!dateMatches) {
  //       return false;
  //     }

  //     /*
  //     ==========================================
  //     FLIGHT PASSES ALL FILTERS
  //     ==========================================
  //     */

  //     return true;
  //   });

  //   return result.sort((a, b) => {
  //     const dir = sortConfig.direction === 'asc' ? 1 : -1;

  //     switch (sortConfig.key) {
  //       case 'Airline': {
  //         const nameA = a.Segments[0]?.Airline_Name || "";
  //         const nameB = b.Segments[0]?.Airline_Name || "";
  //         return nameA.localeCompare(nameB) * dir;
  //       }

  //       case 'Departure': {
  //         const tsA = parseFlightDateTime(a.Segments[0]?.Departure_DateTime) ?? 0;
  //         const tsB = parseFlightDateTime(b.Segments[0]?.Departure_DateTime) ?? 0;
  //         return (tsA - tsB) * dir;
  //       }

  //       case 'Duration': {
  //         const durationA = getTotalDurationMinutes(a);
  //         const durationB = getTotalDurationMinutes(b);
  //         return (durationA - durationB) * dir;
  //       }

  //       case 'Arrival': {
  //         const lastA = a.Segments[a.Segments.length - 1];
  //         const lastB = b.Segments[b.Segments.length - 1];
  //         const tsA = parseFlightDateTime(lastA?.Arrival_DateTime) ?? 0;
  //         const tsB = parseFlightDateTime(lastB?.Arrival_DateTime) ?? 0;
  //         return (tsA - tsB) * dir;
  //       }

  //       case 'Price': {
  //         return (getFlightPrice(a) - getFlightPrice(b)) * dir;
  //       }

  //       default:
  //         return 0; // no sort applied
  //     }
  //   });
  // }, [
  //   allFlights,
  //   filters.stops,
  //   filters.farePolicy,
  //   filters.priceRange,
  //   filters.departureTime,
  //   filters.arrivalTime,
  //   filters.airlines,
  //   filters.others,
  //   filters.selectedDate,
  //   sortConfig
  // ]);

  // useEffect(() => {
  //   const html = document.querySelector("html");

  //   if (html.classList.contains("overflow-hidden")) {
  //     html.classList.remove("overflow-hidden");
  //   } else {
  //     html.classList.add("overflow-hidden");
  //   }
  // }, [resFilterToggle]);

  const handleFareRules = (id) => {
    setFareRules(fareRules === id ? null : id);
  };

  const navigate = useNavigate();

  const origin = searchParams.get("origin");
  const destination = searchParams.get("destination");
  const departureDate = searchParams.get("departureDate");
  const returnDate = searchParams.get("returnDate");
  const adults = searchParams.get("adults");
  const children = searchParams.get("children");
  const infants = searchParams.get("infants");
  const tripType = searchParams.get("tripType");
  const discountFare = searchParams.get("discountFare");
  const travelType = searchParams.get("travelType");
  const cabinClass = searchParams.get("cabinClass");
  const SrCitizen_Search = searchParams.get("SrCitizen_Search");
  const StudentFare_Search = searchParams.get("StudentFare_Search");
  const DefenceFare_Search = searchParams.get("DefenceFare_Search");

  const [specialFare, setSpecialFare] = useState(() => {
    if (StudentFare_Search === "true") return "student";
    if (DefenceFare_Search === "true") return "defence";
    if (SrCitizen_Search === "true") return "senior";

    return "regular";
  });

  const [selectedOrigin, setSelectedOrigin] = useState(origin || "");
  const [selectedDestination, setSelectedDestination] = useState(
    destination || "",
  );
  const [selectedDepartureDate, setSelectedDepartureDate] = useState(
    departureDate || "",
  );
  const [selectedReturnDate, setSelectedReturnDate] = useState(
    returnDate || "",
  );

  const [adultCount, setAdultCount] = useState(Number(adults) || 1);
  const [childrenCount, setChildrenCount] = useState(Number(children) || 0);
  const [infantCount, setInfantCount] = useState(Number(infants) || 0);

  const [selectedCabinClass, setSelectedCabinClass] = useState(cabinClass || 0);
  // eslint-disable-next-line
  const [selectedTripType, setSelectedTripType] = useState(tripType || 0);
  const [flightDrpdwn, setFlightDrpdwn] = useState(false);
  const [selectedOnwardFlight, setSelectedOnwardFlight] = useState(null);
  const [selectedReturnFlight, setSelectedReturnFlight] = useState(null);
  const [onwardFareApiData, setOnwardFareApiData] = useState({});
  const [returnFareApiData, setReturnFareApiData] = useState({});

  const [selectedFlightType, setSelectedFlightType] = useState(
    isRoundTrip === false && discountFare === 'true'
      ? "combined"
      : "individual"
  );

  useEffect(() => {
    const fetchFlights = async () => {
      setLoading(true);

      try {
        const payload = {
          origin,
          destination,
          departureDate,
          returnDate,
          adults,
          children,
          infants,
          tripType,
          discountFare,
          travelType,
          cabinClass,
          SrCitizen_Search,
          StudentFare_Search,
          DefenceFare_Search,
        };

        const response = await http.post("/flight-search", payload);

        const flightList = response?.data?.flightList || {};
        setSearchKey(flightList?.Search_Key || null);

        const tripDetails = flightList?.TripDetails || [];

        if (tripDetails.length === 1) {
          const flights = tripDetails?.[0]?.Flights || [];
          setFlightsList(flights);
          setOnwardFlights([]);
          setReturnFlights([]);
        } else if (tripDetails.length >= 2) {
          const onward = tripDetails.find((trip) => trip.Trip_Id === 0)?.Flights || [];
          const ret = tripDetails.find((trip) => trip.Trip_Id === 1)?.Flights || [];

          setOnwardFlights(onward);
          setReturnFlights(ret);
          setFlightsList([]);
        } else {
          setFlightsList([]);
          setOnwardFlights([]);
          setReturnFlights([]);
        }
      } catch (error) {
        setFlightsList([]);
        setSearchKey(null);
        setOnwardFlights([]);
        setReturnFlights([]);
        console.log("Flight search error:", error);
        setFlightsList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFlights();
  }, [
    origin,
    destination,
    departureDate,
    returnDate,
    adults,
    children,
    infants,
    tripType,
    discountFare,
    travelType,
    cabinClass,
    SrCitizen_Search,
    StudentFare_Search,
    DefenceFare_Search,
  ]);



  useEffect(() => {
    const fetchAirportList = async () => {
      try {
        const response = await http.get("/get-airport-list");

        if (response.data.status) {
          setAirportList(response.data.airportList || []);
        }
      } catch (error) {
        console.log(error);
      }
    };

    fetchAirportList();
  }, []);

  const origins = [
    ...new Map(
      airportList.map((item) => [
        item.origin,
        {
          code: item.origin,
          details: item.origin_details,
        },
      ]),
    ).values(),
  ];

  const destinations = [
    ...new Map(
      airportList
        .filter((item) => item.origin === selectedOrigin)
        .map((item) => [
          item.destination,
          {
            code: item.destination,
            details: item.destination_details,
          },
        ]),
    ).values(),
  ];

  const selectedOriginDetails = origins.find(
    (item) => item.code === selectedOrigin,
  );

  const selectedDestinationDetails = destinations.find(
    (item) => item.code === selectedDestination,
  );

  // eslint-disable-next-line
  const formatFlightDate = (dateTime) => {
    const [datePart] = dateTime.split(" ");
    const [month, day, year] = datePart.split("/");

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
  };

  const handleFlightFareDetails = (flight) => {
    setSelectedFlight(flight);
    setShowFareModal(true);
  };  

  useEffect(() => {
    const fetchFareData = async () => {
      if (!selectedFlight?.Fares?.length) return;
      try {
        const responses = await Promise.all(
          selectedFlight.Fares.map(async (fare) => {
            const fareId = fare.Fare_Id;
            const response = await http.post("/flight-fare-details", {
              fare_id: fareId,
              search_key: searchKey,
              Flight_Key: selectedFlight.Flight_Key,
            });
            return {
              fareId,
              data: response.data,
            };
          }),
        );
        const mappedData = {};
        responses.forEach((item) => {
          mappedData[item.fareId] = item.data;
        });
        setFareApiData(mappedData);
      } catch (error) {
        console.log(error);
      }
    };
    fetchFareData();
  }, [selectedFlight, searchKey]);

  useEffect(() => {
    let isMounted = true;

    const fetchFareDetails = async (selectedFlight) => {
      if (!selectedFlight?.Fares?.length) {
        return {};
      }

      try {
        const responses = await Promise.all(
          selectedFlight.Fares.map(async (fare) => {
            const fareId = fare.Fare_Id;

            const response = await http.post("/flight-fare-details", {
              fare_id: fareId,
              search_key: searchKey,
              Flight_Key: selectedFlight.Flight_Key,
            });

            return {
              fareId,
              data: response.data,
            };
          })
        );

        const mappedData = {};

        responses.forEach(({ fareId, data }) => {
          mappedData[fareId] = data;
        });

        return mappedData;
      } catch (error) {
        console.error("Error fetching fare details:", error);
        return {};
      }
    };

    const fetchAllFareDetails = async () => {
      const [oneWayData, onwardData, returnData] = await Promise.all([
        fetchFareDetails(selectedFlight),
        fetchFareDetails(selectedOnwardFlight),
        fetchFareDetails(selectedReturnFlight),
      ]);

      if (isMounted) {
        setFareApiData(oneWayData);
        setOnwardFareApiData(onwardData);
        setReturnFareApiData(returnData);
      }
    };

    fetchAllFareDetails();

    return () => {
      isMounted = false;
    };
  }, [
    selectedFlight,
    selectedOnwardFlight,
    selectedReturnFlight,
    searchKey,
  ]);



  // eslint-disable-next-line
  const handleFlightDetails = (flight, search_key, fareId, apiFareDetails) => {
    const state = {
      flight,
      search_key,
      fareId,
      adults,
      children,
      infants,
      cabinClass,
      apiFareDetails,
      tripType,
    };

    sessionStorage.setItem(
      `flightDetails_${flight.Flight_Id}`,
      JSON.stringify(state),
    );

    window.open(`/flight-details/${flight.Flight_Id}`, "_blank");
  };

  const adultIncrease = () => {
    setAdultCount((prev) => prev + 1);
  };

  const adultDecrease = () => {
    setAdultCount((prev) => (prev > 1 ? prev - 1 : 1));
  };

  const handleChildrenCount = (type) => {
    if (type === "increase") {
      setChildrenCount((prev) => prev + 1);
    } else {
      setChildrenCount((prev) => (prev > 0 ? prev - 1 : 0));
    }
  };

  const handleInfantCount = (type) => {
    if (type === "increase") {
      setInfantCount((prev) => prev + 1);
    } else {
      setInfantCount((prev) => (prev > 0 ? prev - 1 : 0));
    }
  };

  const handleSearchFlight = (flightType = "individual") => {
    const formatDate = (date) => {
      if (!date) return "";

      const d = new Date(date);

      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    const isCombined = flightType === "combined";

    const params = new URLSearchParams({
      origin: selectedOrigin,
      destination: selectedDestination,
      departureDate: formatDate(selectedDepartureDate),
      returnDate: formatDate(selectedReturnDate),
      adults: adultCount,
      children: childrenCount,
      infants: infantCount,
      tripType: isCombined ? "2" : selectedTripType,
      discountFare: isCombined ? "true" : "false",
      travelType,
      cabinClass: selectedCabinClass,
      SrCitizen_Search,
      StudentFare_Search,
      DefenceFare_Search,
    });

    navigate(`/flight-filter?${params.toString()}`);
  };

  const handleSwap = () => {
    if (!selectedOrigin || !selectedDestination) return;

    const origin = selectedOrigin;
    const destination = selectedDestination;

    setSelectedOrigin(destination);
    setSelectedDestination(origin);
  };

  // const availableAirlines = [
  //   ...new Map(
  //     filteredFlights
  //       .flatMap((flight) => flight.Segments[0] || [])
  //       .map((segment) => {
  //         const code =
  //           segment?.Airline_Code;
  //         if (!code) return null;
  //         return [
  //           code,
  //           {
  //             code,
  //             name: segment?.Airline_Name || code,
  //           },
  //         ];
  //       })
  //       .filter(Boolean)
  //   ).values(),
  // ];

  const cabinClassMap = {
    0: "Economy",
    3: "Premium Economy",
    1: "Business",
    2: "First Class",
  };

  const dates = Array.from({ length: 28 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);

    return date;
  });

  const handleLoaderToggle = () => {
    setLoading(true);

    setTimeout(() => {
      setLoading(false);
    }, 1500);
  };

  const handlePlaneSearch = () => {
    setPlaneSearch(planeInput.trim());
    handleLoaderToggle();
  };

  const handleResetFilters = () => {
    resetFilters();
    setPlaneInput("");
    setPlaneSearch("");
    handleLoaderToggle();
  };

  useEffect(() => {
    const handleOutsideClick = () => {
      setFlightDrpdwn(false);
    };

    if (flightDrpdwn) {
      document.addEventListener("click", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, [flightDrpdwn]);

  const handleRoundTripFareContinue = (fareSelection) => {
    setShowFareModal(false);

    const flightId =
      selectedOnwardFlight?.Flight_Id ||
      selectedReturnFlight?.Flight_Id;

    const flightDetailsState = {
      ...fareSelection,
      search_key: searchKey,
      tripType,
      travelType,
      cabinClass,
      onwardFlight: selectedOnwardFlight,
      returnFlight: selectedReturnFlight,
    };

    sessionStorage.setItem(
      `flightDetails_${flightId}`,
      JSON.stringify(flightDetailsState)
    );

    window.open(`/round-tip/flight-details/${flightId}`, "_blank");
  };

  const handleRoundTripDiscountFareContinue = (selection) => {
    const {
      combinedFlight,
      selectedFare,
      onwardSegments, 
      returnSegments,
    } = selection;

    if (!combinedFlight || !selectedFare) {
      console.error("Combined flight or fare is missing");
      return;
    }

    const flightId = combinedFlight.Flight_Id;

    const flightDetailsState = {
      ...selection,
      search_key: searchKey,
      tripType,
      travelType,
      cabinClass,
      onwardFlight: onwardSegments,
      returnFlight: returnSegments,
      flight: combinedFlight,
      flightId,
    };

    setSelectedFlight(combinedFlight);
    setSelectedFare(selectedFare);
    setShowFareModal(false);

    sessionStorage.setItem(
      `flightDetails_${flightId}`,
      JSON.stringify(flightDetailsState)
    );

    window.open(`/round-tip/flight-details/${flightId}`, "_blank");
  };

  useEffect(() => {
    setSelectedFlightType(
      isRoundTrip === false && discountFare === 'true'
        ? "combined"
        : "individual"
    );
  }, [isRoundTrip, discountFare]);

  const handleCombinedDiscountBookNow = (flight, fare) => {
    setSelectedFlight(flight);
    setSelectedFare(fare);
    setShowFareModal(true);
  };
  

  console.log(showFareModal, 'showFareModalshowFareModalshowFareModal');
  console.log(tripType, 'tripTypetripTypetripType');
  console.log(discountFare, 'discountFarediscountFare');



  if (loading) return <Loader />;

  return (
    <div>
      <style>
        {`
          @media only screen and (max-width: 600px){
            header {
              z-index: 9999;
            }

            .bottom-res-nav-menu {
              z-index: 9999;
            }
        `}
      </style>

      <div className="sdfsdf655 djinsdjkncv">
        {/* <!-- ================= FLIGHT SEARCH SECTION ================= --> */}
        <section className="menu-section srch-filtr-wrpper">
          {window.innerWidth <= 600 && (
            <>
              <div className="disnikjfisdf my-3">
                <div className="container">
                  <div className="duinushducsdc bg-white p-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <div className="fvgdfvd">
                        <div className="docmosdfsdf">
                          <h4 className="mb-1">
                            {selectedOriginDetails?.details?.city} -{" "}
                            {selectedDestinationDetails?.details?.city}
                          </h4>

                          <p className="mb-0">16 Jul | 1 Adult | Economy</p>
                        </div>
                      </div>

                      <div className="bgujhgb">
                        <div className="docmosdfsdf">
                          <span
                            className="d-flex flex-column align-items-center gap-1"
                            onClick={() =>
                              setFlightFilterResToggle((prev) => !prev)
                            }
                          >
                            <i className="fa-solid fa-pencil"></i> Edit
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`${flightFilterResToggle ? "flight-filtr-responsve-backdrop" : "flight-filtr-responsve-backdrop flight-filtr-responsve-backdrop-hide"} position-fixed start-0 top-0 bottom-0 end-0`}
              ></div>
            </>
          )}

          <div
            className={`${flightFilterResToggle ? "xvbzcnvxbdvffg xvbzcnvxbdvffg-show" : "xvbzcnvxbdvffg"}`}
          >
            {window.innerWidth <= 600 && (
              <div className="jdhbjejndkjwerewr d-flex align-items-center justify-content-between position-relative text-center p-3">
                <h5 className="mb-0">Modify Flight Search</h5>

                <i
                  onClick={() => setFlightFilterResToggle(false)}
                  className="fa-solid fa-xmark"
                ></i>
              </div>
            )}

            <div className="flight-main-card p-0">
              <div className="flight-content-area">
                <div className="flight-trip-type">
                  <div className="container d-flex align-items-center">
                    <div className="checkbox-wrapper-15 me-4 py-2">
                      <input
                        className="inp-cbx"
                        id="cbx-15"
                        name="flight"
                        type="radio"
                        value="0"
                        checked={tripType === "0"}
                        readOnly
                        style={{ display: "none" }}
                      />

                      <label className="cbx" htmlFor="cbx-15">
                        <span className="iucfjsdccsd">
                          <i className="bi bi-airplane"></i>
                        </span>

                        <span className="knkjsdfsdfged">One Way</span>
                      </label>
                    </div>

                    <div className="checkbox-wrapper-15 mx-4 py-2">
                      <input
                        className="inp-cbx"
                        id="cbx-16"
                        name="flight"
                        type="radio"
                        value="1"
                        checked={tripType === "1"}
                        readOnly
                        style={{ display: "none" }}
                      />

                      <label className="cbx" htmlFor="cbx-16">
                        <span className="iucfjsdccsd">
                          <i className="bi bi-arrow-repeat"></i>
                        </span>

                        <span className="knkjsdfsdfged">Round Trip</span>
                      </label>
                    </div>

                    <div className="checkbox-wrapper-15 ms-4 py-2">
                      <input
                        className="inp-cbx"
                        id="cbx-17"
                        name="flight"
                        type="radio"
                        value="2"
                        checked={tripType === "2"}
                        readOnly
                        style={{ display: "none" }}
                      />

                      <label className="cbx" htmlFor="cbx-17">
                        <span className="iucfjsdccsd">
                          <i className="fa-solid fa-spinner"></i>
                        </span>

                        <span className="knkjsdfsdfged">Multi City</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="diauhsdlfskogf py-4">
                  <div className="container">
                    <div className="form row">
                      <div className="col-lg-10">
                        <div className="row mb-4">
                          <div className="col-lg-5">
                            <div className="row">
                              <div className="col-md-5 col-5">
                                <label className="form-label">
                                  Departure From
                                </label>

                                <select
                                  className="form-control"
                                  value={selectedOrigin}
                                  onChange={(e) => {
                                    setSelectedOrigin(e.target.value);
                                    setSelectedDestination("");
                                  }}
                                >
                                  <option value="">Select Origin</option>

                                  {origins.map((origin, index) => (
                                    <option key={index} value={origin.code}>
                                      {origin.details
                                        ? `${origin.code} - ${origin.details.city}, ${origin.details.country} - ${origin.details.airport_name}`
                                        : origin.code}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="col-md-2 col-2 text-center res-btwn-crcl">
                                <div
                                  className="circle"
                                  onClick={handleSwap}
                                  style={{
                                    cursor: "pointer",
                                    marginTop: "25px",
                                  }}
                                >
                                  <i className="fa-solid fa-right-left"></i>
                                </div>
                              </div>

                              <div className="col-md-5 col-5">
                                <div className="ps-3">
                                  <label className="form-label">Going To</label>

                                  <select
                                    className="form-control"
                                    value={selectedDestination}
                                    onChange={(e) =>
                                      setSelectedDestination(e.target.value)
                                    }
                                    disabled={!selectedOrigin}
                                  >
                                    <option value="">Select Destination</option>

                                    {destinations.map((destination, index) => (
                                      <option
                                        key={index}
                                        value={destination.code}
                                      >
                                        {destination.details
                                          ? `${destination.code} - ${destination.details.city}, ${destination.details.country} - ${destination.details.airport_name}`
                                          : destination.code}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="col-lg-7">
                            <div className="row dnfggfshgjhfghdff">
                              <div className="col-md-4 col-md-4 col-sm-6 col-6">
                                <label className="form-label">
                                  Departure Date
                                </label>

                                <DatePicker
                                  selected={
                                    selectedDepartureDate
                                      ? new Date(selectedDepartureDate)
                                      : null
                                  }
                                  onChange={(date) =>
                                    setSelectedDepartureDate(date)
                                  }
                                  minDate={new Date()}
                                  dateFormat="dd MMM yyyy"
                                  className="form-control"
                                  onKeyDown={(e) => e.preventDefault()}
                                  onPaste={(e) => e.preventDefault()}
                                />
                              </div>

                              <div className="col-md-4 col-md-4 col-sm-6 col-6">
                                <label className="form-label">
                                  Return Date
                                </label>

                                <DatePicker
                                  selected={
                                    selectedReturnDate
                                      ? new Date(selectedReturnDate)
                                      : null
                                  }
                                  onChange={(date) =>
                                    setSelectedReturnDate(date)
                                  }
                                  minDate={new Date()}
                                  dateFormat="dd MMM yyyy"
                                  className="form-control"
                                  onKeyDown={(e) => e.preventDefault()}
                                  onPaste={(e) => e.preventDefault()}
                                />
                              </div>

                              <div className="col-md-4 col-md-4 col-sm-6 col-6 position-relative">
                                <label className="form-label">
                                  Travellers & Class
                                </label>

                                {/* <div className="form-control hotel-input" */}
                                {/* onClick={() => setFlightDrpdwn(prev => !prev)} */}
                                {/* > */}
                                {/* {adultCount} Adult{adultCount > 1 ? "s" : ""} •{" "} */}
                                {/* {childrenCount} Child{childrenCount > 0 ? "ren" : ""} */}
                                {/* {infantCount} Infant{infantCount > 0 ? "s" : ""} */}
                                {/* </div> */}

                                <div
                                  className="form-control hotel-input vdxbfcsffff"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFlightDrpdwn((prev) => !prev);
                                  }}
                                >
                                  {adultCount} Adult{adultCount > 1 ? "s" : ""}{" "}
                                  • {childrenCount} Child • {infantCount} Infant
                                </div>

                                {flightDrpdwn && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="rg-drpdwn dfghdgfsfee position-absolute p-4 rounded-2 bg-white"
                                  >
                                    <div className="d-flex align-items-center justify-content-between mb-3">
                                      <div className="diweirkwer d-flex flex-column">
                                        <p className="mb-0 dnfreqer">Adults</p>

                                        <span>12+ Years</span>
                                      </div>

                                      <div className="defgeghwewr d-flex align-items-center px-2 py-1">
                                        <button
                                          type="button"
                                          onClick={adultDecrease}
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-dash-lg"></i>
                                        </button>

                                        <input
                                          type="number"
                                          value={adultCount}
                                          placeholder="1"
                                          className="form-control"
                                        />

                                        <button
                                          type="button"
                                          onClick={adultIncrease}
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-plus-lg"></i>
                                        </button>
                                      </div>
                                    </div>

                                    <div className="d-flex align-items-center justify-content-between mb-3">
                                      <div className="diweirkwer d-flex flex-column">
                                        <p className="mb-0 dnfreqer">
                                          Children
                                        </p>

                                        <span>2 - 12 Years</span>
                                      </div>

                                      <div className="defgeghwewr d-flex align-items-center px-2 py-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleChildrenCount("decrease")
                                          }
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-dash-lg"></i>
                                        </button>

                                        <input
                                          type="number"
                                          value={childrenCount}
                                          className="form-control"
                                        />

                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleChildrenCount("increase")
                                          }
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-plus-lg"></i>
                                        </button>
                                      </div>
                                    </div>

                                    <div className="d-flex align-items-center justify-content-between mb-3">
                                      <div className="diweirkwer d-flex flex-column">
                                        <p className="mb-0 dnfreqer">Infant</p>

                                        <span>0 - 2 Years</span>
                                      </div>

                                      <div className="defgeghwewr d-flex align-items-center px-2 py-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleInfantCount("decrease")
                                          }
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-dash-lg"></i>
                                        </button>

                                        <input
                                          type="number"
                                          value={infantCount}
                                          placeholder="1"
                                          className="form-control"
                                        />

                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleInfantCount("increase")
                                          }
                                          className="btn-transparent"
                                        >
                                          <i className="bi bi-plus-lg"></i>
                                        </button>
                                      </div>
                                    </div>

                                    <div className="doeiwjrpwere">
                                      <div className="checkbox-wrapper-15">
                                        <input
                                          className="inp-cbx"
                                          id="cbx-16c"
                                          name="flightad"
                                          type="radio"
                                          style={{ display: "none" }}
                                          checked={selectedCabinClass === "0"}
                                          onChange={() =>
                                            setSelectedCabinClass("0")
                                          }
                                          // onChange={() => setCabinClass("0")}
                                        />

                                        <label
                                          className="cbx"
                                          htmlFor="cbx-16c"
                                        >
                                          <span>
                                            <svg
                                              width="12px"
                                              height="9px"
                                              viewBox="0 0 12 9"
                                            >
                                              <polyline points="1 5 4 8 11 1" />
                                            </svg>
                                          </span>
                                          <span>Economy</span>
                                        </label>
                                      </div>

                                      <div className="checkbox-wrapper-15">
                                        <input
                                          className="inp-cbx"
                                          id="cbx-16n"
                                          name="flightad"
                                          type="radio"
                                          style={{ display: "none" }}
                                          checked={selectedCabinClass === "3"}
                                          onChange={() =>
                                            setSelectedCabinClass("3")
                                          }
                                          // onChange={() => setCabinClass("3")}
                                        />

                                        <label
                                          className="cbx"
                                          htmlFor="cbx-16n"
                                        >
                                          <span>
                                            <svg
                                              width="12px"
                                              height="9px"
                                              viewBox="0 0 12 9"
                                            >
                                              <polyline points="1 5 4 8 11 1" />
                                            </svg>
                                          </span>
                                          <span>Premium Economy</span>
                                        </label>
                                      </div>

                                      <div className="checkbox-wrapper-15">
                                        <input
                                          className="inp-cbx"
                                          id="cbx-16j"
                                          name="flightad"
                                          type="radio"
                                          style={{ display: "none" }}
                                          checked={selectedCabinClass === "1"}
                                          onChange={() =>
                                            setSelectedCabinClass("1")
                                          }
                                          // onChange={() => setCabinClass("1")}
                                        />

                                        <label
                                          className="cbx"
                                          htmlFor="cbx-16j"
                                        >
                                          <span>
                                            <svg
                                              width="12px"
                                              height="9px"
                                              viewBox="0 0 12 9"
                                            >
                                              <polyline points="1 5 4 8 11 1" />
                                            </svg>
                                          </span>
                                          <span>Business</span>
                                        </label>
                                      </div>

                                      <div className="checkbox-wrapper-15">
                                        <input
                                          className="inp-cbx"
                                          id="cbx-16i"
                                          name="flightad"
                                          type="radio"
                                          style={{ display: "none" }}
                                          checked={selectedCabinClass === "2"}
                                          onChange={() =>
                                            setSelectedCabinClass("2")
                                          }
                                          // onChange={() => setCabinClass("2")}
                                        />

                                        <label
                                          className="cbx"
                                          htmlFor="cbx-16i"
                                        >
                                          <span>
                                            <svg
                                              width="12px"
                                              height="9px"
                                              viewBox="0 0 12 9"
                                            >
                                              <polyline points="1 5 4 8 11 1" />
                                            </svg>
                                          </span>
                                          <span>First Class</span>
                                        </label>
                                      </div>
                                    </div>

                                    <div className="text-end">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFlightDrpdwn(false);
                                          handleSearchFlight();
                                        }}
                                        className="btn btn-tour mt-3"
                                      >
                                        APPLY
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="col-lg-12">
                          <h6 className="mb-3">
                            <b>SPECIAL FARES</b>
                          </h6>

                          <div className="d-flex gap-2 flex-wrap dfkmkdf">
                            <div className="asdfhgjhhghgf">
                              <input
                                className="inp-cbx"
                                id="cbx-lh"
                                name="specialFare"
                                type="radio"
                                value="regular"
                                checked={specialFare === "regular"}
                                onChange={(e) => setSpecialFare(e.target.value)}
                                style={{ display: "none" }}
                              />

                              <label className="cbx" htmlFor="cbx-lh">
                                <span>Regular</span>
                              </label>
                            </div>

                            <div className="asdfhgjhhghgf">
                              <input
                                className="inp-cbx"
                                id="cbx-ku"
                                name="specialFare"
                                type="radio"
                                value="student"
                                checked={specialFare === "student"}
                                onChange={(e) => setSpecialFare(e.target.value)}
                                style={{ display: "none" }}
                              />

                              <label className="cbx" htmlFor="cbx-ku">
                                <span>Student</span>
                              </label>
                            </div>

                            <div className="asdfhgjhhghgf">
                              <input
                                className="inp-cbx"
                                id="cbx-kh"
                                name="specialFare"
                                type="radio"
                                value="defence"
                                checked={specialFare === "defence"}
                                onChange={(e) => setSpecialFare(e.target.value)}
                                style={{ display: "none" }}
                              />

                              <label className="cbx" htmlFor="cbx-kh">
                                <span>Armed Forces</span>
                              </label>
                            </div>

                            <div className="asdfhgjhhghgf">
                              <input
                                className="inp-cbx"
                                id="cbx-gd"
                                name="specialFare"
                                type="radio"
                                value="senior"
                                checked={specialFare === "senior"}
                                onChange={(e) => setSpecialFare(e.target.value)}
                                style={{ display: "none" }}
                              />

                              <label className="cbx" htmlFor="cbx-gd">
                                <span>Senior Citizen</span>
                              </label>
                            </div>

                            <div className="asdfhgjhhghgf">
                              <input
                                className="inp-cbx"
                                id="cbx-asd"
                                name="specialFare"
                                type="radio"
                                value="doctor"
                                checked={specialFare === "doctor"}
                                onChange={(e) => setSpecialFare(e.target.value)}
                                style={{ display: "none" }}
                              />

                              <label className="cbx" htmlFor="cbx-asd">
                                <span>Doctor & Nurses</span>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="col-lg-2">
                        <button
                          className="searchbt"
                          onClick={handleSearchFlight}
                        >
                          Search Flight
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="flight-results-section py-5">
          <div className="container">
            <div className="row g-4">
              {/* <!-- ================= LEFT FILTER SIDEBAR ================= --> */}
              <div className="col-lg-3 jiksnzjisd pe-0">
                {window.innerWidth <= 991 && (
                  <div
                    onClick={() => setResFilterToggle(false)}
                    className={`${resFilterToggle ? "filter-card-res-backdrop" : "filter-card-res-backdrop filter-card-res-backdrop-hide"} position-fixed w-100 h-100 top-0 start-0 end-0 bottom-0`}
                  ></div>
                )}

                <div className="filter-card sticky-top">
                  <div
                    onClick={() => setResFilterToggle((prev) => !prev)}
                    className="filter-header d-flex justify-content-between align-items-center mb-1 pb-2"
                  >
                    <h5 className="mb-0">
                      <i className="fa-solid d-none me-1 fa-sliders"></i>{" "}
                      Filters
                    </h5>

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetFilters();
                      }}
                      className="reset-link"
                    >
                      <i className="fa-solid fa-arrow-rotate-left"></i> Reset
                    </div>
                  </div>

                  <div
                    className={
                      resFilterToggle
                        ? "disennksjhkf"
                        : "disennksjhkf disennksjhkf-hide"
                    }
                  >
                    {window.innerWidth <= 991 && (
                      <div className="dimodjhiuhsdf d-flex align-items-center justify-content-between p-3">
                        <h5 className="mb-0">Filter</h5>

                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetFilters();
                          }}
                          className="reset-link"
                        >
                          <i className="fa-solid fa-arrow-rotate-left"></i>{" "}
                          Reset
                        </div>
                      </div>
                    )}

                    <div
                      className={`${window.innerWidth <= 991 ? "px-3 pt-3" : ""} dijnsihfsdlf`}
                    >
                    
                    
                    {tripType === "1" && (
                      <div className="flight-filter-box flht-fltr-wrapper mt-0 pb-3" data-tour="view-section">
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Flight Selection View
                            </span>
                          </div> 
                          <i onClick={() => toggleFilter("view")} className={expandedFilters.view ? "fa-solid fa-caret-up flight-filter-icon" : "fa-solid fa-caret-down flight-filter-icon"}></i>
                        </div>

                        {expandedFilters.view && (
                        <div className="flight-filter-content dhsxdcfdhdfgsxf d-flex flex-fill">
                          <label htmlFor="csdf" className="flex-fill mb-0" data-tour="view-individual">
                            <input
                              id="csdf"
                              name="flightType"
                              className="d-none position-absolute"
                              type="radio"
                              value="individual"
                              checked={selectedFlightType === "individual"}
                              onChange={() => {
                                setSelectedFlightType("individual");
                                handleSearchFlight("individual");
                              }}
                            />
                            <span>Individual Flights</span>
                          </label>
                          <label htmlFor="vsdda" className="flex-fill mb-0" data-tour="view-combined">
                            <input
                              id="vsdda"
                              name="flightType"
                              className="d-none position-absolute"
                              type="radio"
                              value="combined"
                              checked={selectedFlightType === "combined"}
                              onChange={() => {
                                setSelectedFlightType("combined");
                                handleSearchFlight("combined");
                              }}
                            />
                            <span>Combined Flights</span>
                          </label>
                        </div>
                        )}
                      </div>
                    )}

                      {/*Plane Number*/}

                      <div
                        className="flight-filter-box flht-fltr-wrapper pb-3"
                        data-tour="view-section"
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Search By Plane Number
                            </span>
                          </div>

                          <i
                            onClick={() => toggleFilter("planeNumber")}
                            className={
                              expandedFilters.planeNumber
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.planeNumber && (
                          <div className="flight-filter-content dhsxdcfdhdfgsxf border-0">
                            <div className="ndkehr-inner position-relative">
                              <input
                                className="form-control"
                                placeholder="Enter Plane Number"
                                value={planeInput}
                                onChange={(e) => {
                                  setPlaneInput(e.target.value);
                                  // clearing the box clears the filter immediately
                                  if (!e.target.value.trim())
                                    setPlaneSearch("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handlePlaneSearch();
                                }}
                              />

                              <button
                                type="button"
                                className="btn position-absolute btn-tour"
                                onClick={handlePlaneSearch}
                              >
                                <i className="fa-solid fa-plane-up"></i>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Stops */}
                      <div
                        className={`${expandedFilters.stops ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">Stops</span>
                          </div>
                          <i
                            onClick={() => toggleFilter("stops")}
                            className={
                              expandedFilters.stops
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.stops && (
                          <div className="flight-filter-content">
                            <div className="form-check suggested-item ps-0">
                              <div className="checkbox-wrapper-33">
                                <label className="checkbox">
                                  <input
                                    type="checkbox"
                                    value="NON_STOP"
                                    checked={filters.stops.includes("NON_STOP")}
                                    onChange={() => {
                                      toggleStop("NON_STOP");
                                      handleLoaderToggle();
                                    }}
                                    className="checkbox__trigger visuallyhidden"
                                  />
                                  <span className="checkbox__symbol">
                                    <svg
                                      aria-hidden="true"
                                      className="icon-checkbox"
                                      width="28px"
                                      height="28px"
                                      viewBox="0 0 28 28"
                                      version="1.1"
                                      xmlns="http://www.w3.org/2000/svg"
                                    >
                                      <path d="M4 14l8 7L24 7" />
                                    </svg>
                                  </span>
                                  <p className="checkbox__textwrapper">
                                    Non-Stop
                                  </p>
                                </label>
                              </div>
                            </div>

                            <div className="form-check suggested-item ps-0">
                              <div className="checkbox-wrapper-33">
                                <label className="checkbox">
                                  <input
                                    type="checkbox"
                                    value="1_CHANGE"
                                    checked={filters.stops.includes("1_CHANGE")}
                                    onChange={() => {
                                      toggleStop("1_CHANGE");
                                      handleLoaderToggle();
                                    }}
                                    className="checkbox__trigger visuallyhidden"
                                  />
                                  <span className="checkbox__symbol">
                                    <svg
                                      aria-hidden="true"
                                      className="icon-checkbox"
                                      width="28px"
                                      height="28px"
                                      viewBox="0 0 28 28"
                                      version="1.1"
                                      xmlns="http://www.w3.org/2000/svg"
                                    >
                                      <path d="M4 14l8 7L24 7" />
                                    </svg>
                                  </span>
                                  <p className="checkbox__textwrapper">
                                    1 Change
                                  </p>
                                </label>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Fare Policy */}
                      <div
                        className={`${expandedFilters.farePolicy ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Fare Policy
                            </span>
                          </div>
                          <i
                            onClick={() => toggleFilter("farePolicy")}
                            className={
                              expandedFilters.farePolicy
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.farePolicy && (
                          <div className="flight-filter-content">
                            <div className="form-check suggested-item ps-0">
                              <div className="checkbox-wrapper-33">
                                <label className="checkbox">
                                  <input
                                    type="checkbox"
                                    value="NON_REFUNDABLE"
                                    checked={filters.farePolicy.includes(
                                      "NON_REFUNDABLE",
                                    )}
                                    onChange={() => {
                                      toggleFarePolicy("NON_REFUNDABLE");
                                      handleLoaderToggle();
                                    }}
                                    className="checkbox__trigger visuallyhidden"
                                  />
                                  <span className="checkbox__symbol">
                                    <svg
                                      aria-hidden="true"
                                      className="icon-checkbox"
                                      width="28px"
                                      height="28px"
                                      viewBox="0 0 28 28"
                                      version="1.1"
                                      xmlns="http://www.w3.org/2000/svg"
                                    >
                                      <path d="M4 14l8 7L24 7" />
                                    </svg>
                                  </span>
                                  <p className="checkbox__textwrapper">
                                    Non Refundable
                                  </p>
                                </label>
                              </div>
                            </div>

                            <div className="form-check suggested-item ps-0">
                              <div className="checkbox-wrapper-33">
                                <label className="checkbox">
                                  <input
                                    type="checkbox"
                                    value="REFUNDABLE"
                                    checked={filters.farePolicy.includes(
                                      "REFUNDABLE",
                                    )}
                                    onChange={() => {
                                      toggleFarePolicy("REFUNDABLE");
                                      handleLoaderToggle();
                                    }}
                                    className="checkbox__trigger visuallyhidden"
                                  />
                                  <span className="checkbox__symbol">
                                    <svg
                                      aria-hidden="true"
                                      className="icon-checkbox"
                                      width="28px"
                                      height="28px"
                                      viewBox="0 0 28 28"
                                      version="1.1"
                                      xmlns="http://www.w3.org/2000/svg"
                                    >
                                      <path d="M4 14l8 7L24 7" />
                                    </svg>
                                  </span>
                                  <p className="checkbox__textwrapper">
                                    Refundable
                                  </p>
                                </label>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Fare Policy */}
                      <div
                        className={`${expandedFilters.farePolicy ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Search By Airlines
                            </span>
                          </div>
                          <i
                            onClick={() => toggleFilter("airlines")}
                            className={
                              expandedFilters.airlines
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.airlines && (
                          <div className="flight-filter-content">
                            {availableAirlines.map((airline) => (
                              <div
                                className="form-check suggested-item ps-0"
                                key={airline.code}
                              >
                                <div className="checkbox-wrapper-33">
                                  <label className="checkbox">
                                    <input
                                      type="checkbox"
                                      value={airline.code}
                                      checked={filters.airlines.includes(
                                        airline.code,
                                      )}
                                      onChange={() => {
                                        toggleAirline(airline.code);
                                        handleLoaderToggle();
                                      }}
                                      className="checkbox__trigger visuallyhidden"
                                    />
                                    <span className="checkbox__symbol">
                                      <svg
                                        aria-hidden="true"
                                        className="icon-checkbox"
                                        width="28px"
                                        height="28px"
                                        viewBox="0 0 28 28"
                                        version="1.1"
                                        xmlns="http://www.w3.org/2000/svg"
                                      >
                                        <path d="M4 14l8 7L24 7" />
                                      </svg>
                                    </span>
                                    <p className="checkbox__textwrapper">
                                      <img
                                        src={`/images/${airline.code}.svg`}
                                        alt={airline.name}
                                      />{" "}
                                      {airline.name}
                                    </p>

                                    <span className="airline-count">
                                      ({airline.count})
                                    </span>
                                  </label>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Price Range */}
                      <div
                        className={`${expandedFilters.priceRange ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Price Range
                            </span>
                          </div>
                          <i
                            onClick={() => toggleFilter("priceRange")}
                            className={
                              expandedFilters.priceRange
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.priceRange && (
                          <div className="flight-filter-content">
                            <div className="price-filter">
                              <Slider
                                value={filters.priceRange}
                                min={0}
                                max={50000}
                                onChange={(e, newValue) =>
                                  setPriceRange(newValue)
                                }
                                // onChangeCommitted={handleLoaderToggle}
                                valueLabelDisplay="off"
                              />
                              <div className="price-values">
                                <span>
                                  ₹{" "}
                                  {filters.priceRange[0].toLocaleString(
                                    "en-IN",
                                  )}
                                </span>
                                <span>
                                  ₹{" "}
                                  {filters.priceRange[1].toLocaleString(
                                    "en-IN",
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Departure Time */}
                      <div
                        className={`${expandedFilters.departureTime ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Departure Time <span>(BOM)</span>
                            </span>
                          </div>
                          <i
                            onClick={() => toggleFilter("departureTime")}
                            className={
                              expandedFilters.departureTime
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.departureTime && (
                          <div className="uidnkmomkfsdf d-flex align-items-center gap-1 my-2">
                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="departure"
                                checked={filters.departureTime.includes(
                                  "BEFORE_6AM",
                                )}
                                onChange={() => {
                                  toggleDepartureTime("BEFORE_6AM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d1.png" alt="" />
                              <p className="mb-0">
                                Before <br /> 6 AM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="departure"
                                checked={filters.departureTime.includes(
                                  "6AM_12PM",
                                )}
                                onChange={() => {
                                  toggleDepartureTime("6AM_12PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d2.png" alt="" />
                              <p className="mb-0">
                                6 AM - <br /> 12 PM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="departure"
                                checked={filters.departureTime.includes(
                                  "12PM_6PM",
                                )}
                                onChange={() => {
                                  toggleDepartureTime("12PM_6PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d3.png" alt="" />
                              <p className="mb-0">
                                12 PM - <br /> 6 PM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="departure"
                                checked={filters.departureTime.includes(
                                  "AFTER_6PM",
                                )}
                                onChange={() => {
                                  toggleDepartureTime("AFTER_6PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d4.png" alt="" />
                              <p className="mb-0">
                                After <br /> 6 PM
                              </p>
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Arrival Time */}
                      <div
                        className={`${expandedFilters.arrivalTime ? "" : "pb-3"} flight-filter-box flht-fltr-wrapper`}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">
                              Arrival Time <span>(DEL)</span>
                            </span>
                          </div>
                          <i
                            onClick={() => toggleFilter("arrivalTime")}
                            className={
                              expandedFilters.arrivalTime
                                ? "fa-solid fa-caret-up flight-filter-icon"
                                : "fa-solid fa-caret-down flight-filter-icon"
                            }
                          ></i>
                        </div>

                        {expandedFilters.arrivalTime && (
                          <div className="uidnkmomkfsdf d-flex align-items-center gap-1 my-2">
                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="arrival"
                                checked={filters.arrivalTime.includes(
                                  "BEFORE_6AM",
                                )}
                                onChange={() => {
                                  toggleArrivalTime("BEFORE_6AM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d1.png" alt="" />
                              <p className="mb-0">
                                Before <br /> 6 AM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="arrival"
                                checked={filters.arrivalTime.includes(
                                  "6AM_12PM",
                                )}
                                onChange={() => {
                                  toggleArrivalTime("6AM_12PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d2.png" alt="" />
                              <p className="mb-0">
                                6 AM - <br /> 12 PM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="arrival"
                                checked={filters.arrivalTime.includes(
                                  "12PM_6PM",
                                )}
                                onChange={() => {
                                  toggleArrivalTime("12PM_6PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d3.png" alt="" />
                              <p className="mb-0">
                                12 PM - <br /> 6 PM
                              </p>
                            </label>

                            <label className="nihnuidnuiwehrwer">
                              <input
                                type="checkbox"
                                name="arrival"
                                checked={filters.arrivalTime.includes(
                                  "AFTER_6PM",
                                )}
                                onChange={() => {
                                  toggleArrivalTime("AFTER_6PM");
                                  handleLoaderToggle();
                                }}
                                className="d-none position-absolute"
                              />
                              <img src="/images/d4.png" alt="" />
                              <p className="mb-0">
                                After <br /> 6 PM
                              </p>
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Others */}
                      <div
                        className="flight-filter-box flht-fltr-wrapper"
                        style={{ borderBottom: 0 }}
                      >
                        <div className="flight-filter-header d-flex justify-content-between align-items-center flight-filter-toggle">
                          <div className="flight-filter-left">
                            <span className="flight-filter-title">Others</span>
                          </div>
                          <i className="fa-solid fa-caret-up flight-filter-icon"></i>
                        </div>

                        <div className="flight-filter-content">
                          <div className="form-check suggested-item ps-0 mb-0">
                            <div className="checkbox-wrapper-33">
                              <label className="checkbox">
                                <input
                                  type="checkbox"
                                  value="SAME_DAY_ARRIVAL"
                                  checked={filters.others.includes(
                                    "SAME_DAY_ARRIVAL",
                                  )}
                                  onChange={() => {
                                    toggleOtherFilter("SAME_DAY_ARRIVAL");
                                    handleLoaderToggle();
                                  }}
                                  className="checkbox__trigger visuallyhidden"
                                />
                                <span className="checkbox__symbol">
                                  <svg
                                    aria-hidden="true"
                                    className="icon-checkbox"
                                    width="28px"
                                    height="28px"
                                    viewBox="0 0 28 28"
                                    version="1.1"
                                    xmlns="http://www.w3.org/2000/svg"
                                  >
                                    <path d="M4 14l8 7L24 7" />
                                  </svg>
                                </span>
                                <p className="checkbox__textwrapper">
                                  Same Day Arrival
                                </p>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* <!-- ================= RIGHT SIDE GOES HERE ================= --> */}
              <div className="col-lg-9">
                <div className="ajhfbmuihehee d-flex justify-content-between align-items-center mb-4">
                  <h5 className="fw-semibold mb-0">
                    {isRoundTrip
                      ? `${onwardFlights.length} Onward Flights • ${returnFlights.length} Return Flights`
                      : `${filteredFlights.length} Flights Found on Your Search`}
                  </h5>

                  <div className="sort-area">
                    <p className="mb-0">Sort By :</p>

                    <select>
                      <option>Recommended</option>
                      <option>Lowest Price</option>
                      <option>Fastest</option>
                    </select>
                  </div>
                </div>

                {!isLoggedIn && (
                  <div className="save-banner mb-4">
                    <span>
                      Sign in now and get exclusive discounts on your flight
                      booking
                    </span>
                    <button
                      className="sign-btn"
                      onClick={() => setLoginRegModal(true)}
                    >
                      Sign In
                    </button>
                  </div>
                )}

                <div className="dubyasyufsdf sgsdgsfzsdf position-relative mb-3">
                  <Swiper
                    modules={[Navigation, Pagination]}
                    spaceBetween={0}
                    slidesPerView={7}
                    navigation
                    pagination={false}
                    loop={false}
                    breakpoints={{
                      280: {
                        slidesPerView: 3,
                      },
                      768: {
                        slidesPerView: 5,
                      },
                      992: {
                        slidesPerView: 7,
                      },
                    }}
                  >
                    {dates.map((date, index) => {
                      const inputId = `date-${index}`;
                      const isSelected = Boolean(
                        filters.selectedDate &&
                        date.toDateString() ===
                          new Date(filters.selectedDate).toDateString(),
                      );

                      return (
                        <SwiperSlide key={index}>
                          <label
                            htmlFor={inputId}
                            className="doihimfdsf d-flex flex-column align-items-center gap-1 position-relative px-2 py-1"
                          >
                            <input
                              id={inputId}
                              type="radio"
                              name="fdgdsvfv"
                              className="d-none position-absolute"
                              checked={isSelected}
                              onChange={() => setSelectedDate(date)}
                            />

                            <p className="mb-0">
                              {date.toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                              })}
                            </p>
                          </label>
                        </SwiperSlide>
                      );
                    })}
                  </Swiper>
                </div>
                
                {isRoundTrip === false && (
                  <div className="dubyasyufsdf mb-3 p-1">
                    <div className="col-lg-10">
                      <table className="table mb-0">
                        <tbody>
                          <tr className="text-center">
                            <th
                              className={`text-start ${sortConfig.key === "Airline" ? "active" : ""}`}
                              onClick={() => handleSort("Airline")}
                            >
                              <img src="/images/flightdas.png" alt="" /> Airline{" "}
                              <i
                                className={`bi ${sortConfig.direction === "desc" ? "bi-arrow-up" : "bi-arrow-down"}`}
                              ></i>
                            </th>

                            <th
                              className={`text-start ${sortConfig.key === "Departure" ? "active" : ""}`}
                              onClick={() => handleSort("Departure")}
                            >
                              <img src="/images/airplane.png" alt="" />{" "}
                              <span style={{ position: "relative", zIndex: 999 }}>
                                Departure{" "}
                                <i
                                  className={`bi ${sortConfig.direction === "desc" ? "bi-arrow-up" : "bi-arrow-down"}`}
                                ></i>
                              </span>
                            </th>

                            <th
                              className={`text-start ${sortConfig.key === "Duration" ? "active" : ""}`}
                              onClick={() => handleSort("Duration")}
                            >
                              <img src="/images/repeat.png" alt="" /> Duration{" "}
                              <i
                                className={`bi ${sortConfig.direction === "desc" ? "bi-arrow-up" : "bi-arrow-down"}`}
                              ></i>
                            </th>

                            <th
                              className={`text-start ${sortConfig.key === "Arrival" ? "active" : ""}`}
                              onClick={() => handleSort("Arrival")}
                            >
                              <img src="/images/airplane.png" alt="" />{" "}
                              <span style={{ position: "relative", zIndex: 999 }}>
                                Arrival{" "}
                                <i
                                  className={`bi ${sortConfig.direction === "desc" ? "bi-arrow-up" : "bi-arrow-down"}`}
                                ></i>
                              </span>
                            </th>

                            <th
                              className={`text-end ${sortConfig.key === "Price" ? "active" : ""}`}
                              onClick={() => handleSort("Price")}
                            >
                              <img src="/images/money.png" alt="" /> Price{" "}
                              <i
                                className={`bi ${sortConfig.direction === "desc" ? "bi-arrow-up" : "bi-arrow-down"}`}
                              ></i>
                            </th>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flight-filtr-wrppr">
                  {isRoundTrip === true && discountFare === "false" ? (
                    <div onClick={() => {
                        if (!resRoundTripReturn.startTrip) {
                          toggleResRoundTripReturn("startTrip");
                          toggleResRoundTripReturn("returnTrip");
                        }
                      }} className="round-trip-container">
                      <div className={`round-trip-column ${resRoundTripReturn.startTrip ? "" : "res-round-trip-onward-col"}`}>
                        <div className="round-trip-heading mb-3">
                          <div className="trip-heading-item">
                            <strong>
                              {
                                onwardFlights?.[0]?.Segments?.[0]?.Origin_City?.match(
                                  /\((.*?)\)/,
                                )?.[1]
                              }
                              {" → "}
                              {
                                onwardFlights?.[0]?.Segments?.[
                                  onwardFlights?.[0]?.Segments?.length - 1
                                ]?.Destination_City?.match(/\((.*?)\)/)?.[1]
                              }
                            </strong>
                          </div>
                        </div>

                        {filteredOnwardFlights.length > 0 ? (
                          filteredOnwardFlights.map((flight, index) => {
                            const segments = flight?.Segments || [];
                            const firstSegment = segments?.[0];
                            const lastSegment = segments?.[segments.length - 1];
                            const fare = flight?.Fares?.[0]?.FareDetails?.[0];
                            const price = Number(fare?.Total_Amount || 0);
                            return (
                              <div
                                key={flight?.Flight_Id || `onward-${index}`}
                                className={`flight-card mb-3 ${
                                  selectedOnwardFlight?.Flight_Id ===
                                  flight?.Flight_Id
                                    ? "selected"
                                    : ""
                                }`}
                                onClick={() => setSelectedOnwardFlight(flight)}
                              >
                                <div className="d-flex align-items-center gap-2 mb-3">
                                  <img
                                    src={`https://images.kiwi.com/airlines/64/${firstSegment?.Airline_Code}.png`}
                                    className="airline-logo"
                                    alt=""
                                    onError={(e) => {
                                      e.target.src = "./images/indigo.png";
                                    }}
                                  />

                                  <div>
                                    <strong>
                                      {firstSegment?.Airline_Name}
                                    </strong>

                                    <small className="d-block text-muted">
                                      {firstSegment?.Airline_Code}{" "}
                                      {firstSegment?.Flight_Number}
                                    </small>
                                  </div>
                                </div>
                                <div className="flight-route-row">
                                  <div className="airport-info text-start">
                                    <h4>
                                      {
                                        firstSegment?.Departure_DateTime?.split(
                                          " ",
                                        )[1]
                                      }
                                    </h4>

                                    <strong>
                                      {
                                        firstSegment?.Origin_City?.match(
                                          /\((.*?)\)/,
                                        )?.[1]
                                      }
                                    </strong>

                                    <small
                                      style={{
                                        fontWeight: 500,
                                        color:
                                          "var(--light-highlighted-text-color)",
                                      }}
                                    >
                                      Terminal {firstSegment?.Origin_Terminal}
                                    </small>
                                  </div>

                                  {/* DURATION */}
                                  <div className="flight-duration text-center">
                                    <small>
                                      {segments
                                        .map((segment) => {
                                          const [hours, minutes] =
                                            segment.Duration.split(":");

                                          return `${hours}h ${minutes}m`;
                                        })
                                        .join(" + ")}
                                    </small>

                                    <div className="flight-line">
                                      <span></span>

                                      <div className="plane-icon">✈</div>

                                      <span></span>
                                    </div>

                                    <small>
                                      {segments.length === 1
                                        ? "Non stop"
                                        : `${segments.length - 1} Stop`}
                                    </small>
                                  </div>

                                  {/* ARRIVAL */}
                                  <div className="airport-info text-end">
                                    <h4>
                                      {
                                        lastSegment?.Arrival_DateTime?.split(
                                          " ",
                                        )[1]
                                      }
                                    </h4>

                                    <strong>
                                      {
                                        lastSegment?.Destination_City?.match(
                                          /\((.*?)\)/,
                                        )?.[1]
                                      }
                                    </strong>
                                    <small
                                      style={{
                                        fontWeight: 500,
                                        color:
                                          "var(--light-highlighted-text-color)",
                                      }}
                                    >
                                      Terminal{" "}
                                      {lastSegment?.Destination_Terminal}
                                    </small>
                                  </div>
                                </div>
                                <div className="flight-bottom">
                                  <div>
                                    <small>Cabin</small>

                                    <p>{fare?.FareClasses?.[0]?.CabinClass}</p>
                                  </div>

                                  <div>
                                    <small>Baggage</small>

                                    <p>
                                      {fare?.Free_Baggage?.Check_In_Baggage}
                                    </p>
                                  </div>

                                  <div className="flight-price">
                                    <strong>₹ {price.toLocaleString()}</strong>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center p-4">
                            <h5>No Onward Flights Match Your Filters</h5>
                          </div>
                        )}
                      </div>

                      <div onClick={() => {
                        if (!resRoundTripReturn.returnTrip) {
                          toggleResRoundTripReturn("returnTrip");
                          toggleResRoundTripReturn("startTrip");
                        }
                      }} className={`round-trip-column ${resRoundTripReturn.returnTrip ? "" : "res-round-trip-return-col"}`}>
                        {/* RETURN HEADING */}
                        <div className="round-trip-heading mb-3">
                          <div className="trip-heading-item">
                            <strong>
                              {
                                returnFlights?.[0]?.Segments?.[0]?.Origin_City?.match(
                                  /\((.*?)\)/,
                                )?.[1]
                              }
                              {" → "}
                              {
                                returnFlights?.[0]?.Segments?.[
                                  returnFlights?.[0]?.Segments?.length - 1
                                ]?.Destination_City?.match(/\((.*?)\)/)?.[1]
                              }
                            </strong>
                          </div>
                        </div>

                        {/* RETURN FLIGHTS */}
                        {filteredReturnFlights.length > 0 ? (
                          filteredReturnFlights.map((flight, index) => {
                            const segments = flight?.Segments || [];

                            const firstSegment = segments?.[0];

                            const lastSegment = segments?.[segments.length - 1];

                            const fare = flight?.Fares?.[0]?.FareDetails?.[0];

                            const price = Number(fare?.Total_Amount || 0);

                            return (
                              <div
                                key={flight?.Flight_Id || `return-${index}`}
                                className={`flight-card mb-3 ${
                                  selectedReturnFlight?.Flight_Id ===
                                  flight?.Flight_Id
                                    ? "selected"
                                    : ""
                                }`}
                                onClick={() => setSelectedReturnFlight(flight)}
                              >
                                <div className="d-flex align-items-center gap-2 mb-3">
                                  <img
                                    src={`https://images.kiwi.com/airlines/64/${firstSegment?.Airline_Code}.png`}
                                    className="airline-logo"
                                    alt=""
                                    onError={(e) => {
                                      e.target.src = "./images/indigo.png";
                                    }}
                                  />

                                  <div>
                                    <strong>
                                      {firstSegment?.Airline_Name}
                                    </strong>

                                    <small className="d-block text-muted">
                                      {firstSegment?.Airline_Code}{" "}
                                      {firstSegment?.Flight_Number}
                                    </small>
                                  </div>
                                </div>

                                <div className="flight-route-row">
                                  <div className="airport-info text-start">
                                    <h4>
                                      {
                                        firstSegment?.Departure_DateTime?.split(
                                          " ",
                                        )[1]
                                      }
                                    </h4>

                                    <strong>
                                      {
                                        firstSegment?.Origin_City?.match(
                                          /\((.*?)\)/,
                                        )?.[1]
                                      }
                                    </strong>
                                    <small
                                      style={{
                                        fontWeight: 500,
                                        color:
                                          "var(--light-highlighted-text-color)",
                                      }}
                                    >
                                      Terminal {firstSegment?.Origin_Terminal}
                                    </small>
                                  </div>

                                  <div className="flight-duration text-center">
                                    <small>
                                      {segments
                                        .map((segment) => {
                                          const [hours, minutes] =
                                            segment.Duration.split(":");

                                          return `${hours}h ${minutes}m`;
                                        })
                                        .join(" + ")}
                                    </small>

                                    <div className="flight-line">
                                      <span></span>

                                      <div className="plane-icon">✈</div>

                                      <span></span>
                                    </div>

                                    <small>
                                      {segments.length === 1
                                        ? "Non stop"
                                        : `${segments.length - 1} Stop`}
                                    </small>
                                  </div>

                                  <div className="airport-info text-end">
                                    <h4>
                                      {
                                        lastSegment?.Arrival_DateTime?.split(
                                          " ",
                                        )[1]
                                      }
                                    </h4>

                                    <strong>
                                      {
                                        lastSegment?.Destination_City?.match(
                                          /\((.*?)\)/,
                                        )?.[1]
                                      }
                                    </strong>

                                    <small
                                      style={{
                                        fontWeight: 500,
                                        color:
                                          "var(--light-highlighted-text-color)",
                                      }}
                                    >
                                      Terminal{" "}
                                      {lastSegment?.Destination_Terminal}
                                    </small>
                                  </div>
                                </div>

                                <div className="flight-bottom">
                                  <div>
                                    <small>Cabin</small>
                                    <p>{fare?.FareClasses?.[0]?.CabinClass}</p>
                                  </div>
                                  <div>
                                    <small>Baggage</small>
                                    <p>
                                      {fare?.Free_Baggage?.Check_In_Baggage}
                                    </p>
                                  </div>
                                  <div className="flight-price">
                                    <strong>₹ {price.toLocaleString()}</strong>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center p-4">
                            <h5>No Return Flights Match Your Filters</h5>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : isRoundTrip === false && discountFare === "true" ? (
                    <div className="discount-fare-container">
                      {filteredFlights.length > 0 ? (
                        filteredFlights.map((flight, index) => {
                          const segments = flight?.Segments || [];

                          // Separate onward and return flights
                          const onwardSegments = segments.filter(
                            (segment) => segment?.Return_Flight !== true,
                          );

                          const returnSegments = segments.filter(
                            (segment) => segment?.Return_Flight === true,
                          );

                          const onwardFirst = onwardSegments[0];
                          const onwardLast =
                            onwardSegments[onwardSegments.length - 1];

                          const returnFirst = returnSegments[0];
                          const returnLast =
                            returnSegments[returnSegments.length - 1];

                          // Round-trip fare details
                          const fareDetails =
                            flight?.Fares?.[0]?.FareDetails?.[0];

                          const totalAmount = Number(
                            fareDetails?.Total_Amount || 0,
                          );
                          const instantDiscount = Number(
                            fareDetails?.Promo_Discount || 0,
                          );

                          // Baggage
                          const baggage = fareDetails?.Free_Baggage || {};

                          const checkInBaggage =
                            baggage?.Check_In_Baggage || "";
                          // const handBaggage = baggage?.Hand_Baggage || "";

                          // Format API date: MM/DD/YYYY HH:mm
                          const formatFlightDate = (dateTime) => {
                            if (!dateTime) {
                              return { date: "--", time: "--" };
                            }

                            const [datePart, timePart] = dateTime.split(" ");

                            if (!datePart || !timePart) {
                              return { date: "--", time: "--" };
                            }

                            const [month, day, year] = datePart.split("/");

                            const date = new Date(
                              Number(year),
                              Number(month) - 1,
                              Number(day),
                            );

                            const formattedDate = date.toLocaleDateString(
                              "en-GB",
                              {
                                weekday: "short",
                                day: "2-digit",
                                month: "short",
                              },
                            );

                            const [hours, minutes] = timePart
                              .split(":")
                              .map(Number);

                            const formattedTime = new Date(
                              2000,
                              0,
                              1,
                              hours,
                              minutes,
                            ).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: false,
                            });

                            return {
                              date: formattedDate,
                              time: formattedTime,
                            };
                          };

                          // Calculate duration using the first departure and last arrival
                          const getDuration = (first, last) => {
                            if (
                              !first?.Departure_DateTime ||
                              !last?.Arrival_DateTime
                            ) {
                              return "--";
                            }

                            const parseDateTime = (value) => {
                              const [datePart, timePart] = value.split(" ");
                              const [month, day, year] = datePart.split("/");
                              const [hours, minutes] = timePart
                                .split(":")
                                .map(Number);

                              return new Date(
                                Number(year),
                                Number(month) - 1,
                                Number(day),
                                hours,
                                minutes,
                              );
                            };

                            const start = parseDateTime(
                              first.Departure_DateTime,
                            );
                            const end = parseDateTime(last.Arrival_DateTime);

                            const diff = end.getTime() - start.getTime();

                            if (Number.isNaN(diff) || diff < 0) {
                              return "--";
                            }

                            const totalMinutes = Math.floor(diff / 60000);
                            const hours = Math.floor(totalMinutes / 60);
                            const minutes = totalMinutes % 60;

                            return `${String(hours).padStart(2, "0")}h : ${String(
                              minutes,
                            ).padStart(2, "0")}m`;
                          };

                          // Render only the requested journey
                          const renderLeg = (
                            first,
                            last,
                            legSegments,
                            label,
                          ) => {
                            if (!first || !last) return null;

                            const departure = formatFlightDate(
                              first.Departure_DateTime,
                            );
                            const arrival = formatFlightDate(
                              last.Arrival_DateTime,
                            );

                            const fareClasses = fareDetails?.FareClasses || [];

                            // Get cabin class based on flight segment
                            const segmentId = label === "onward" ? 0 : 1;

                            const cabinClass =
                              fareClasses.find(
                                (item) => Number(item.Segment_Id) === segmentId,
                              )?.CabinClass || "--";

                            const stopCount = Math.max(
                              legSegments.length - 1,
                              0,
                            );

                            return (
                              <div
                                className={`discount-flight-leg ${label}-leg`}
                                key={label}
                              >
                                {/* Departure */}
                                <div className="discount-time-block">
                                  <small>{departure.date}</small>
                                  <strong>{departure.time}</strong>
                                  <span>
                                    {first.Origin_City || first.Origin}
                                  </span>
                                </div>

                                {/* Duration and stops */}
                                <div className="discount-duration-block">
                                  <small>{getDuration(first, last)}</small>

                                  <div className="discount-duration-line" />

                                  <small>
                                    {stopCount === 0
                                      ? "Non-Stop"
                                      : `${stopCount} Stop${stopCount > 1 ? "s" : ""}`}
                                  </small>
                                </div>

                                {/* Arrival */}
                                <div className="discount-time-block discount-arrival">
                                  <small>{arrival.date}</small>
                                  <strong>{arrival.time}</strong>
                                  <span>
                                    {last.Destination_City || last.Destination}
                                  </span>
                                </div>

                                {/* Cabin and Baggage */}
                                <div className="flight-bottom">
                                  <div>
                                    <small>Cabin</small>
                                    <p>{cabinClass}</p>
                                  </div>

                                  <div>
                                    <small>Baggage</small>
                                    <p>
                                      {checkInBaggage
                                        ? checkInBaggage.split("|")[0]
                                        : "--"}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          };

                          return (
                            <div
                              className="discount-flight-card"
                              key={flight?.Flight_Id || index}
                            >
                              <div className="discount-flight-main">
                                {/* Airline information */}
                                <div className="discount-airline">
                                  <img
                                    src={`https://images.kiwi.com/airlines/64/${
                                      onwardFirst?.Airline_Code ||
                                      flight?.Airline_Code
                                    }.png`}
                                    alt={onwardFirst?.Airline_Name || "Airline"}
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                    }}
                                  />

                                  <div>
                                    <strong>
                                      {onwardFirst?.Airline_Name ||
                                        flight?.Airline_Code ||
                                        "Airline"}
                                    </strong>

                                    <small>
                                      {onwardFirst?.Airline_Code}{" "}
                                      {onwardFirst?.Flight_Number?.trim()},
                                      {returnFirst?.Flight_Number?.trim()}
                                    </small>
                                  </div>
                                </div>

                                {/* Onward and Return Flights - Two Columns */}
                                <div className="discount-flight-journeys row">
                                  {/* Onward Flight - col-md-6 */}
                                  <div className="col-md-6 discount-journey-column">
                                    <div className="discount-journey-label">
                                      ONWARD
                                    </div>

                                    {renderLeg(
                                      onwardFirst,
                                      onwardLast,
                                      onwardSegments,
                                      "onward",
                                    )}
                                  </div>

                                  {/* Return Flight - col-md-6 */}
                                  <div className="col-md-6 discount-journey-column">
                                    <div className="discount-journey-label">
                                      RETURN
                                    </div>

                                    {renderLeg(
                                      returnFirst,
                                      returnLast,
                                      returnSegments,
                                      "return",
                                    )}
                                  </div>
                                </div>

                                {/* Price and booking actions */}
                                <div className="discount-flight-price">
                                  <h5>
                                    ₹ {totalAmount.toLocaleString("en-IN")}
                                  </h5>

                                  {instantDiscount > 0 && (
                                    <small className="discount-instant">
                                      ₹{" "}
                                      {instantDiscount.toLocaleString("en-IN")}{" "}
                                      Instant Discount
                                    </small>
                                  )}

                                  <button
                                    type="button"
                                    className="discount-book-btn"
                                    onClick={() =>
                                      handleCombinedDiscountBookNow(
                                        flight,
                                        flight?.Fares?.[0],
                                      )
                                    }
                                  >
                                    BOOK NOW
                                  </button>

                                  {/* <button
                                    type="button"
                                    className="discount-more-fares"
                                    onClick={() => handleFlightFareDetails(flight)}
                                  >
                                    More Fares <span>⌄</span>
                                  </button> */}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-center p-5">
                          <h5>No Discount Fare Flights Available</h5>
                        </div>
                      )}
                    </div>
                  ) : filteredFlights.length > 0 ? (
                    filteredFlights.map((flight, index) => {
                      const firstSegment = flight?.Segments?.[0];
                      const lastSegment =
                        flight?.Segments?.[flight?.Segments?.length - 1];
                      const cheapestFare = flight?.Fares?.[0]?.FareDetails?.[0];
                      const destinationSegment = lastSegment || firstSegment;

                      return (
                        <div className="flight-card" key={index}>
                          <div className="flight-body">
                            <div className="duihnjaka">
                              <div className="row">
                                {/* Airline Details */}
                                <div className="col-lg-10">
                                  <div className="d-flex align-items-center justify-content-between gap-2">
                                    <div className="uiajsdkcoijzczx d-flex gap-3 align-items-center justify-content-between">
                                      <img
                                        src={`https://images.kiwi.com/airlines/64/${firstSegment.Airline_Code}.png`}
                                        className="airline-logo"
                                        alt=""
                                        onError={(e) => {
                                          e.target.src = "./images/indigo.png";
                                        }}
                                      />

                                      <div className="gfjh55">
                                        <div className="fw-semibold">
                                          {firstSegment.Airline_Name}
                                        </div>

                                        <p className="mb-0">
                                          <small className="sjkdnfslfs text-muted">
                                            {firstSegment.Airline_Code}{" "}
                                            {firstSegment.Flight_Number}
                                          </small>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="d-flex align-items-center justify-content-between">
                                      <div className="price-section d-flex flex-column align-items-end">
                                        <p className="mb-0">
                                          <small className="sjkdnfslfs">
                                            From
                                          </small>
                                        </p>

                                        <h4 className="mb-0">
                                          <strong>
                                            ₹{" "}
                                            {cheapestFare?.Total_Amount?.toLocaleString()}
                                          </strong>
                                        </h4>

                                        <small>per traveller</small>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="icsnduhh row align-items-center mt-2">
                                    {/* Airline Details */}
                                    <div className="col-2">
                                      <div className="gfjh55 text-start">
                                        <h5 className="fw-semibold mb-0 d-flex flex-column gap-1">
                                          <span>
                                            {firstSegment.Origin_City.match(
                                              /\((.*?)\)/,
                                            )?.[1] || ""}
                                          </span>

                                          <span>
                                            {firstSegment.Origin_City.replace(
                                              /\s*\(.*?\)/g,
                                              "",
                                            ).trim()}
                                          </span>

                                          {/* to
                                        {firstSegment.Destination_City.replace(
                                          /\s*\(.*?\)/g,
                                          "",
                                        ).trim()} */}
                                          {/* {formatFlightDate(firstSegment.Departure_DateTime)} */}
                                        </h5>

                                        <small
                                          style={{
                                            fontWeight: 500,
                                            color:
                                              "var(--light-highlighted-text-color)",
                                          }}
                                        >
                                          Terminal{" "}
                                          {firstSegment.Origin_Terminal}
                                        </small>
                                      </div>

                                      {/* <a href="/" className="compare-link">
                                                          Add to compare +
                                                      </a> */}
                                    </div>

                                    {/* Time Section */}
                                    <div className="col-8">
                                      <div className="time-wrapper d-flex justify-content-between gap-4 ps-3">
                                        <div className="text-center pt-1">
                                          <h5 className="mb-0">
                                            {
                                              firstSegment.Departure_DateTime.split(
                                                " ",
                                              )[1]
                                            }
                                          </h5>
                                        </div>

                                        <div className="duration-wrapper flex-fill text-center">
                                          <small className="dyusbnbsdhfc ufsidnfijsdfsdf">
                                            {/* {flight.Segments
                                                                      .map(segment => segment.Duration)
                                                                      .join(" + ")} */}
                                            {flight.Segments.map((segment) => {
                                              const [hours, minutes] =
                                                segment.Duration.split(":");
                                              return `${hours}h ${minutes}m`;
                                            }).join(" + ")}
                                          </small>

                                          <div className="dinsjihfnsidhfsdf d-flex align-items-center justify-content-center position-relative my-2">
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

                                          <small className="dyusbnbsdhfc">
                                            <div className="stop-info mt-2">
                                              {/* <img src="./images/stop.png" alt="" /> */}

                                              {flight.Segments.length === 1
                                                ? "Non Stop"
                                                : `${
                                                    flight.Segments.length - 1
                                                  } Stop, ${flight.Segments.slice(
                                                    0,
                                                    -1,
                                                  )
                                                    .map((s) => s.Destination)
                                                    .join(", ")}`}
                                            </div>
                                          </small>
                                        </div>

                                        <div className="text-center pt-1">
                                          <h5 className="mb-0">
                                            {
                                              lastSegment.Arrival_DateTime.split(
                                                " ",
                                              )[1]
                                            }
                                          </h5>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Price */}
                                    <div className="col-2">
                                      <div className="gfjh55 text-end">
                                        <h5 className="fw-semibold d-flex flex-column mb-0 gap-1">
                                          <span>
                                            {destinationSegment.Destination_City.match(
                                              /\((.*?)\)/,
                                            )?.[1] || ""}
                                          </span>

                                          <span>
                                            {destinationSegment.Destination_City.replace(
                                              /\s*\(.*?\)/g,
                                              "",
                                            ).trim()}
                                          </span>

                                          {/* {formatFlightDate(firstSegment.Departure_DateTime)} */}
                                        </h5>

                                        <small
                                          style={{
                                            fontWeight: 500,
                                            color:
                                              "var(--light-highlighted-text-color)",
                                          }}
                                        >
                                          Terminal{" "}
                                          {
                                            destinationSegment.Destination_Terminal
                                          }
                                        </small>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Price */}
                                <div className="col-lg-2">
                                  <div className="dikijasdlfdsf d-inline-flex flex-column justify-content-between align-items-end w-100">
                                    <div className="offer-strip d-flex justify-content-between align-items-center">
                                      <div className="doasjjishnidchsd dhzdfsFsdf d-flex align-items-center gap-2">
                                        <div className="dosncjknzkczxc position-relative rounded-circle">
                                          <img
                                            src="./images/fire.png"
                                            className="position-absolute top-50 start-50 translate-middle img-fluid"
                                            alt=""
                                          />
                                        </div>

                                        <div className="dinsdlcjiodsfc">
                                          <small>Seats Left</small>{" "}
                                          <p className="mb-0">
                                            {flight.Fares[0]?.Seats_Available}{" "}
                                            Seats Left
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    <button
                                      className="btn btn-tour mb-2"
                                      onClick={() =>
                                        handleFlightFareDetails(flight)
                                      }
                                    >
                                      View Price
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flight-top d-flex justify-content-between align-items-center mt-2">
                            <div className="uhncoikcdf d-flex align-items-center">
                              <div className="heart bg-white">
                                <img src="./images/likeicon.png" alt="" />
                              </div>

                              {/* <span className="cheapest">
                                                {cheapestFare?.Refundable ? "Refundable" : "Cheapest"}
                                            </span> */}
                              <p className="mb-0">
                                {flight.IsLCC
                                  ? "Low Cost Carrier"
                                  : "Full Service Airline"}
                              </p>
                            </div>

                            <div className="offer-strip d-flex justify-content-between align-items-center">
                              <div className="doasjjishnidchsd dfhdbdfsff d-flex align-items-center gap-2">
                                <div className="dosncjknzkczxc position-relative rounded-circle">
                                  <img
                                    src="./images/seatb.png"
                                    className="position-absolute top-50 start-50 translate-middle img-fluid"
                                    alt=""
                                  />
                                </div>

                                <div className="dinsdlcjiodsfc">
                                  <small>Cabin</small>{" "}
                                  <p className="mb-0">
                                    {cheapestFare?.FareClasses?.[0]?.CabinClass}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="offer-strip d-flex justify-content-between align-items-center">
                              <div className="doasjjishnidchsd cbdfzadsd d-flex align-items-center gap-2">
                                <div className="dosncjknzkczxc position-relative rounded-circle">
                                  <img
                                    src="./images/luggageb.png"
                                    className="position-absolute top-50 start-50 translate-middle img-fluid"
                                    alt=""
                                  />
                                </div>

                                <div className="dinsdlcjiodsfc">
                                  <small>Baggage</small>{" "}
                                  <p className="mb-0">
                                    {
                                      cheapestFare?.Free_Baggage
                                        ?.Check_In_Baggage
                                    }{" "}
                                    Check-In
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="offer-strip d-flex justify-content-between align-items-center">
                              <div className="doasjjishnidchsd dgcfghbgsef d-flex align-items-center gap-2">
                                <div className="dosncjknzkczxc position-relative rounded-circle">
                                  <img
                                    src="./images/school-bag.png"
                                    className="position-absolute top-50 start-50 translate-middle img-fluid"
                                    alt=""
                                  />
                                </div>

                                <div className="dinsdlcjiodsfc">
                                  <small>Cabin Baggage</small>{" "}
                                  <p className="mb-0">
                                    {cheapestFare?.Free_Baggage?.Hand_Baggage}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* <span className="rating">5.0</span> */}

                            {/* <div className="stop-info"> */}
                            {/* <img src="./images/stop.png" alt="" /> */}

                            {/* {flight.Segments.length === 1
                                ? "Non Stop"
                                : `${flight.Segments.length - 1} Stop, ${flight.Segments.slice(
                                    0,
                                    -1,
                                  )
                                    .map((s) => s.Destination)
                                    .join(", ")}`}
                            </div> */}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center p-5">
                      <h5 className="mb-3">
                        <b>No Matching Flights Available</b>
                      </h5>
                      <p className="mb-0">
                        Unfortunately, there are no flights available for your
                        selected route and dates.
                        <br />
                        Try adjusting your search to explore more options.
                      </p>
                    </div>
                  )}

                  {/* FIXED BOTTOM BOOKING SUMMARY */}
                  {tripType === "1" &&
                    selectedOnwardFlight &&
                    selectedReturnFlight && (
                      <div style={flightFilterResToggle ? {zIndex: 999} : {}} className="round-trip-booking-bar">
                        <div className="iancjnsxnc">
                          <div className="uidnuier d-flex flex-fill">
                            {/* ONWARD FLIGHT */}
                            <div className="booking-flight-section">
                              <div className="booking-airline">
                                <img
                                  src={`https://images.kiwi.com/airlines/64/${
                                    selectedOnwardFlight?.Segments?.[0]
                                      ?.Airline_Code
                                  }.png`}
                                  alt=""
                                  onError={(e) => {
                                    e.currentTarget.src = "/images/indigo.png";
                                  }}
                                />

                                <strong>
                                  {
                                    selectedOnwardFlight?.Segments?.[0]
                                      ?.Airline_Name
                                  }
                                </strong>
                              </div>

                              <div className="booking-flight-details">
                                <div>
                                  <strong>
                                    {
                                      selectedOnwardFlight?.Segments?.[0]?.Departure_DateTime?.split(
                                        " ",
                                      )[1]
                                    }
                                  </strong>

                                  <small>
                                    {
                                      selectedOnwardFlight?.Segments?.[0]?.Origin_City?.match(
                                        /\((.*?)\)/,
                                      )?.[1]
                                    }
                                  </small>
                                </div>

                                <div className="booking-route">
                                  <span>⟶</span>
                                  <small>
                                    {selectedOnwardFlight?.Segments.map(
                                      (segment) => {
                                        const [hours, minutes] =
                                          segment.Duration.split(":");

                                        return `${hours}h ${minutes}m`;
                                      },
                                    ).join(" + ")}
                                  </small>
                                  <small>
                                    {selectedOnwardFlight?.Segments?.length ===
                                    1
                                      ? "Non Stop"
                                      : `${selectedOnwardFlight?.Segments?.length - 1} Stop`}
                                  </small>
                                </div>

                                <div>
                                  <strong>
                                    {
                                      selectedOnwardFlight?.Segments?.[
                                        selectedOnwardFlight?.Segments?.length -
                                          1
                                      ]?.Arrival_DateTime?.split(" ")[1]
                                    }
                                  </strong>

                                  <small>
                                    {
                                      selectedOnwardFlight?.Segments?.[
                                        selectedOnwardFlight?.Segments?.length -
                                          1
                                      ]?.Destination_City?.match(
                                        /\((.*?)\)/,
                                      )?.[1]
                                    }
                                  </small>
                                </div>

                                <div className="booking-flight-price">
                                  ₹{" "}
                                  {Number(
                                    selectedOnwardFlight?.Fares?.[0]
                                      ?.FareDetails?.[0]?.Total_Amount || 0,
                                  ).toLocaleString("en-IN")}
                                </div>
                              </div>
                            </div>

                            {/* RETURN FLIGHT */}
                            <div className="booking-flight-section">
                              <div className="booking-airline">
                                <img
                                  src={`https://images.kiwi.com/airlines/64/${
                                    selectedReturnFlight?.Segments?.[0]
                                      ?.Airline_Code
                                  }.png`}
                                  alt=""
                                  onError={(e) => {
                                    e.currentTarget.src = "/images/indigo.png";
                                  }}
                                />

                                <strong>
                                  {
                                    selectedReturnFlight?.Segments?.[0]
                                      ?.Airline_Name
                                  }
                                </strong>
                              </div>

                              <div className="booking-flight-details">
                                <div>
                                  <strong>
                                    {
                                      selectedReturnFlight?.Segments?.[0]?.Departure_DateTime?.split(
                                        " ",
                                      )[1]
                                    }
                                  </strong>

                                  <small>
                                    {
                                      selectedReturnFlight?.Segments?.[0]?.Origin_City?.match(
                                        /\((.*?)\)/,
                                      )?.[1]
                                    }
                                  </small>
                                </div>

                                <div className="booking-route">
                                  <span>⟶</span>
                                  <small>
                                    {selectedReturnFlight?.Segments.map(
                                      (segment) => {
                                        const [hours, minutes] =
                                          segment.Duration.split(":");

                                        return `${hours}h ${minutes}m`;
                                      },
                                    ).join(" + ")}
                                  </small>
                                  <small>
                                    {selectedReturnFlight?.Segments?.length ===
                                    1
                                      ? "Non Stop"
                                      : `${selectedReturnFlight?.Segments?.length - 1} Stop`}
                                  </small>
                                </div>

                                <div>
                                  <strong>
                                    {
                                      selectedReturnFlight?.Segments?.[
                                        selectedReturnFlight?.Segments?.length -
                                          1
                                      ]?.Arrival_DateTime?.split(" ")[1]
                                    }
                                  </strong>

                                  <small>
                                    {
                                      selectedReturnFlight?.Segments?.[
                                        selectedReturnFlight?.Segments?.length -
                                          1
                                      ]?.Destination_City?.match(
                                        /\((.*?)\)/,
                                      )?.[1]
                                    }
                                  </small>
                                </div>

                                <div className="booking-flight-price">
                                  ₹{" "}
                                  {Number(
                                    selectedReturnFlight?.Fares?.[0]
                                      ?.FareDetails?.[0]?.Total_Amount || 0,
                                  ).toLocaleString("en-IN")}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* TOTAL AND ACTIONS */}
                        <div className="booking-actions">
                          <div className="booking-total">
                            <strong>
                              ₹{" "}
                              {(
                                Number(
                                  selectedOnwardFlight?.Fares?.[0]
                                    ?.FareDetails?.[0]?.Total_Amount || 0,
                                ) +
                                Number(
                                  selectedReturnFlight?.Fares?.[0]
                                    ?.FareDetails?.[0]?.Total_Amount || 0,
                                )
                              ).toLocaleString("en-IN")}
                            </strong>

                            <small>Total Price</small>
                          </div>

                          <button
                            type="button"
                            className="btn-book-now"
                            disabled={
                              !selectedOnwardFlight || !selectedReturnFlight
                            }
                            onClick={() => {
                              setShowFareModal(true);
                            }}
                          >
                            BOOK NOW
                          </button>

                          <button
                            type="button"
                            className="btn-lock-price"
                            onClick={""}
                          >
                            LOCK PRICE
                          </button>
                        </div>
                      </div>
                    )}
                </div>

                {showFareModal && selectedFlight && tripType === "0" && (
                  <div className="flight-fare-modal-backdrop position-fixed top-0 start-0 end-0 bottom-0 w-100 h-100"></div>
                )}
                {showFareModal && selectedFlight && tripType === "0" && (
                  <div
                    className={`${showFareModal && selectedFlight ? "flight-fare-modal" : "flight-fare-modal flight-fare-modal-hide"} bg-white position-fixed start-50 top-50 translate-middle`}
                  >
                    <div className="flight-modal-content">
                      <div className="flight-modal-header d-flex align-items-center justify-content-between px-4 py-3">
                        <h5 className="flight-modal-title mb-0">
                          <img
                            src="./images/favicon.png"
                            className="me-1"
                            alt=""
                          />{" "}
                          <b>
                            Flight Details and Fare Options available for you!
                          </b>
                        </h5>

                        <button
                          type="button"
                          className="btn-close"
                          onClick={() => setShowFareModal(false)}
                        />
                      </div>

                      <div className="flight-modal-body px-4 py-3">
                        <h5>
                          <b>
                            {selectedFlight.Segments[0].Origin} -{" "}
                            {
                              selectedFlight.Segments[
                                selectedFlight.Segments.length - 1
                              ].Destination
                            }
                          </b>
                        </h5>

                        <p className="nfkjiuiewnjer mb-4">
                          <img
                            src={`https://images.kiwi.com/airlines/64/${selectedFlight.Segments[0].Airline_Code}.png`}
                            className="airline-logo m-0 me-2"
                            alt=""
                            onError={(e) => {
                              e.target.src = "./images/indigo.png";
                            }}
                          />
                          {selectedFlight.Segments[0].Airline_Name} · Departure
                          at{" "}
                          {
                            selectedFlight.Segments[0].Departure_DateTime.split(
                              " ",
                            )[1]
                          }{" "}
                          - Arrival at{" "}
                          {
                            selectedFlight.Segments[
                              selectedFlight.Segments.length - 1
                            ].Arrival_DateTime.split(" ")[1]
                          }
                        </p>

                        <div className="icsklmdjfisdfsdf row">
                          <Swiper
                            modules={[Navigation, Pagination]}
                            spaceBetween={20}
                            slidesPerView={3}
                            navigation
                            pagination={false}
                            loop={false}
                            breakpoints={{
                              320: {
                                slidesPerView: 1,
                              },
                              768: {
                                slidesPerView: 2,
                              },
                              992: {
                                slidesPerView: 3,
                              },
                            }}
                          >
                            {selectedFlight.Fares?.filter((fare) => {
                              const adultFare = fare.FareDetails?.find(
                                (detail) => detail.PAX_Type === 0,
                              );

                              const fareCabinClass =
                                adultFare?.FareClasses?.[0]?.CabinClass;

                              const selectedCabinName =
                                cabinClassMap[selectedCabinClass];

                              return (
                                !selectedCabinClass ||
                                fareCabinClass?.toLowerCase() ===
                                  selectedCabinName?.toLowerCase()
                              );
                            }).map((fare, fareIndex) => {
                              const adultFare = fare.FareDetails?.find(
                                (detail) => detail.PAX_Type === 0,
                              );

                              const apiFareDetails = fareApiData[fare.Fare_Id];

                              return (
                                <SwiperSlide>
                                  <label
                                    htmlFor={fareIndex}
                                    key={fareIndex}
                                    className="iujnefjwrwer position-relative rounded mb-3 h-100"
                                  >
                                    <input
                                      type="radio"
                                      id={fareIndex}
                                      value=""
                                      name="cfsdvfvsf"
                                      className="position-absolute d-none"
                                    />

                                    <div className="djiasndkcsi d-flex justify-content-between flex-column h-100">
                                      {/* {fare.FareDetails[0].map((detail, detailIndex) => ( */}
                                      {adultFare && (
                                        <div className="ifuejwifhuer">
                                          <div className="sgdhsfasdff position-relative">
                                            <h5 className="fw-bold mb-0 p-3">
                                              ₹{" "}
                                              {adultFare.Total_Amount.toLocaleString()}
                                              <span
                                                className="cdhnzdfsfzxdd text-muted ms-1"
                                                style={{ fontSize: "14px" }}
                                              >
                                                per adult
                                              </span>
                                            </h5>

                                            <div
                                              className="ijcdsknejke position-absolute top-50 text-uppercase text-white px-3"
                                              style={{ fontSize: "13px" }}
                                            >
                                              {fare.ProductClass === "R"
                                                ? "SAVER"
                                                : fare.ProductClass === "F"
                                                  ? "FLEXI"
                                                  : fare.ProductClass === "P"
                                                    ? "PREMIUM"
                                                    : adultFare.FareClasses?.[0]
                                                        ?.CabinClass}
                                            </div>
                                          </div>

                                          <div className="doieasjdlmsoijf p-3">
                                            {/* Baggage */}
                                            <div className="djnskmlfdsf mb-3">
                                              <h6 className="mb-2">Baggage</h6>

                                              <div className="nxcvxfdcdd mb-1">
                                                <p className="mb-0 d-flex align-items-center">
                                                  <i className="bi me-2 bi-check-circle-fill"></i>
                                                  {
                                                    adultFare.Free_Baggage
                                                      ?.Hand_Baggage
                                                  }{" "}
                                                  Cabin Baggage
                                                </p>
                                              </div>

                                              <div className="nxcvxfdcdd">
                                                <p className="mb-0 d-flex align-items-center">
                                                  <i className="bi me-2 bi-check-circle-fill"></i>
                                                  {
                                                    adultFare.Free_Baggage
                                                      ?.Check_In_Baggage
                                                  }{" "}
                                                  Check-in Baggage
                                                </p>
                                              </div>
                                            </div>

                                            {/* Flexibility */}
                                            <div className="djnskmlfdsf">
                                              <h6 className="mb-2">
                                                Flexibility
                                              </h6>

                                              <div className="duihsfijsd py-2">
                                                <h6 className="mb-2">
                                                  Cancellation Charges
                                                </h6>

                                                {adultFare.CancellationCharges?.map(
                                                  (charge, idx) => (
                                                    <div
                                                      key={idx}
                                                      className="ccnxdfdzsd d-flex mt-1"
                                                    >
                                                      <i className="bi me-2 bi-dash-circle-fill"></i>

                                                      <p className="mb-0">
                                                        {charge.ValueType === 1
                                                          ? `${charge.Value}% of fare`
                                                          : isNaN(
                                                                Number(
                                                                  charge.Value,
                                                                ),
                                                              )
                                                            ? charge.Value
                                                            : `₹${Number(charge.Value).toLocaleString()}`}{" "}
                                                        if cancelled between{" "}
                                                        <strong>
                                                          {charge.DurationFrom}
                                                        </strong>{" "}
                                                        {charge.DurationTypeFrom ===
                                                        0
                                                          ? "hrs"
                                                          : "days"}{" "}
                                                        to{" "}
                                                        <strong>
                                                          {charge.DurationTo}
                                                        </strong>{" "}
                                                        {charge.DurationTypeTo ===
                                                        0
                                                          ? "hrs"
                                                          : "days"}{" "}
                                                        before departure
                                                      </p>
                                                    </div>
                                                  ),
                                                )}
                                              </div>

                                              {/* Reschedule Charges */}
                                              <div className="duihsfijsd py-2">
                                                <h6 className="mb-2">
                                                  Date Change Charges
                                                </h6>

                                                {adultFare.RescheduleCharges?.map(
                                                  (charge, idx) => (
                                                    <div
                                                      key={idx}
                                                      className="ccnxdfdzsd d-flex mt-1"
                                                    >
                                                      <i className="bi me-2 bi-dash-circle-fill"></i>

                                                      <p className="mb-0">
                                                        {charge.ValueType === 1
                                                          ? `${charge.Value}% of fare`
                                                          : isNaN(
                                                                Number(
                                                                  charge.Value,
                                                                ),
                                                              )
                                                            ? charge.Value
                                                            : `₹${Number(charge.Value).toLocaleString()}`}{" "}
                                                        if changed between{" "}
                                                        <strong>
                                                          {charge.DurationFrom}
                                                        </strong>{" "}
                                                        {charge.DurationTypeFrom ===
                                                        0
                                                          ? "hrs"
                                                          : "days"}{" "}
                                                        to{" "}
                                                        <strong>
                                                          {charge.DurationTo}
                                                        </strong>{" "}
                                                        {charge.DurationTypeTo ===
                                                        0
                                                          ? "hrs"
                                                          : "days"}{" "}
                                                        before departure
                                                      </p>
                                                    </div>
                                                  ),
                                                )}
                                              </div>
                                            </div>

                                            {/* Seats & Meals */}
                                            <div className="djnskmlfdsf zbzbszdsad py-2">
                                              <h6 className="mb-2">
                                                Seats, Meals & More
                                              </h6>

                                              <div className="mb-1">
                                                <i className="bi me-2 bi-check-circle-fill"></i>
                                                Chargeable Seats
                                              </div>

                                              <div>
                                                <i className="bi me-2 bi-check-circle-fill"></i>

                                                {fare.Food_onboard === "P"
                                                  ? "Chargeable Meals"
                                                  : "Complimentary Meals"}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                      {/* ))} */}

                                      {apiFareDetails?.status && (
                                        <>
                                          <div className="djnskmlfdsf">
                                            <div className="imdiajojidsf">
                                              <div
                                                onClick={() =>
                                                  handleFareRules(fareIndex)
                                                }
                                                className="d-flex align-items-center justify-content-between px-3 pb-3"
                                              >
                                                <h6 className="d-flex align-items-center mb-0">
                                                  <i className="bi me-1 text-center text-white bi-info-lg"></i>{" "}
                                                  Fare Rules
                                                </h6>

                                                {window.innerWidth > 991 && (
                                                  <i
                                                    className={`${fareRules === fareIndex ? "bi-chevron-up" : "bi-chevron-right"} bi`}
                                                  ></i>
                                                )}

                                                {window.innerWidth <= 991 && (
                                                  <i
                                                    onClick={() =>
                                                      handleFareRules(fareIndex)
                                                    }
                                                    className={`${fareRules === fareIndex ? "bi-x-lg" : "bi-chevron-down"} uinjocjso-icon bi`}
                                                  ></i>
                                                )}
                                              </div>

                                              {fareRules === fareIndex && (
                                                <div className="xnfgsfsdcfe sdjkcnsidjcije position-absolute bg-white w-100 rounded-2 border-top p-3 pe-0">
                                                  <div className="unjcisdosidd me-3 d-flex align-items-center justify-content-between mb-4">
                                                    <h6 className="mb-0 d-flex align-items-center">
                                                      <i className="bi me-1 d-inline-block text-center text-white bi-info-lg"></i>{" "}
                                                      Fare Rules
                                                    </h6>

                                                    <i
                                                      className="fa-solid fa-xmark"
                                                      onClick={() =>
                                                        setFareRules(false)
                                                      }
                                                    ></i>
                                                  </div>

                                                  {apiFareDetails?.fareDetails?.FareRules?.map(
                                                    (rule, ruleIndex) => (
                                                      <div
                                                        key={ruleIndex}
                                                        className="jifjisiudj"
                                                        dangerouslySetInnerHTML={{
                                                          __html:
                                                            rule.FareRuleDesc,
                                                        }}
                                                      />
                                                    ),
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        </>
                                      )}

                                      <div className="okcmksxdcmkvsoij text-end p-3">
                                        <button
                                          className="btn-tour py-2"
                                          onClick={() =>
                                            handleFlightDetails(
                                              selectedFlight,
                                              searchKey,
                                              fare.Fare_Id,
                                              apiFareDetails,
                                            )
                                          }
                                        >
                                          Book Now
                                        </button>
                                      </div>
                                    </div>
                                  </label>
                                </SwiperSlide>
                              );
                            })}
                          </Swiper>
                        </div>
                      </div>

                      {/* <div className="flight-modal-footer text-center px-4 py-2">
                        <button className="btn-tour">Book Now</button>
                      </div> */}
                    </div>
                  </div>
                )}

                {showFareModal && tripType === "1" && (
                  <RoundTripFareModal
                    show={showFareModal}
                    onClose={() => setShowFareModal(false)}
                    onwardFlight={selectedOnwardFlight}
                    returnFlight={selectedReturnFlight}
                    onwardFareApiData={onwardFareApiData}
                    returnFareApiData={returnFareApiData}
                    selectedCabinClass={selectedCabinClass}
                    adults={Number(adults) || 1}
                    onContinue={handleRoundTripFareContinue}
                  />
                )}

                {showFareModal &&
                  discountFare === "true" &&
                  tripType === "2" && (
                    <RoundTripDiscountFareModal
                      show={showFareModal}
                      onClose={() => setShowFareModal(false)}
                      combinedFlight={selectedFlight}
                      selectedFare={selectedFare}
                      adults={Number(adults) || 1}
                      onContinue={handleRoundTripDiscountFareContinue}
                    />
                  )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <FollowUsInstagram />
    </div>
  );
};
