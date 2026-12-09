# Stitch Export to React Route Mapping (All 44 Canonical Screens + Supporting Variants)

| Canonical ID | Screen Name | Stitch Export Folder(s) | Implemented React Route | Component |
|---|---|---|---|---|
| S1 | Splash | `s1_splash` | `/` | `SplashPage.jsx` |
| S2 | Language Selection | `s2_language_selection` | `/language` | `LanguageSelectionPage.jsx` |
| S3 | Mobile Login | `s3_login` | `/login` | `LoginPage.jsx` |
| S4 | OTP Verification | `s4_otp_verification` | `/verify-otp` | `OtpVerificationPage.jsx` |
| S5 | Create Account | `s5_create_account` | `/create-account` | `CreateAccountPage.jsx` |
| S6 | Partner Application Status | `s6_partner_application_status` | `/partner-status` | `PartnerStatusPage.jsx` |
| S7 | Notifications | `s7_notifications` | `/notifications` | `NotificationsPage.jsx` |
| S8 | Help & Support | `s8_help_support` | `/support` | `HelpSupportPage.jsx` |
| S9 | Settings | `s9_settings` | `/settings` | `SettingsPage.jsx` |
| C0 | Customer Home | `c0_customer_home` | `/customer` | `CustomerHomePage.jsx` |
| C1 | Choose Service | `c1_choose_service` | `/customer/choose-service` | `ChooseServicePage.jsx` |
| C2 | Service Details (C2-A..C2-E) | `c2_a_hospital_appointment`, `c2_b_forgotten_medicines_reports`, `c2_c_nurse_wound_dressing`, `c2_d_physiotherapist`, `c2_e_hourly_assistance` | `/customer/service-details/:serviceCode` | `ServiceDetailsPage.jsx` |
| C3 | Service Preferences | `c3_service_preferences` | `/customer/preferences` | `ServicePreferencesPage.jsx` |
| C4 | Add Equipment | `c4_add_equipment` | `/customer/bookings/:bookingId/equipment` | `AddEquipmentPage.jsx` |
| C5 | Price Summary | `c5_price_summary` | `/customer/bookings/:bookingId/summary` | `PriceSummaryPage.jsx` |
| C6 | Payment | `c6_payment` | `/customer/bookings/:bookingId/payment` | `PaymentPage.jsx` |
| C7 | Finding Provider | `c7_finding_provider` | `/customer/bookings/:bookingId/finding` | `FindingProviderPage.jsx` |
| C8 | Provider Assigned | `c8_provider_assigned` | `/customer/bookings/:bookingId/assigned` | `ProviderAssignedPage.jsx` |
| C9 | Live Tracking | `c9_live_tracking` | `/customer/bookings/:bookingId/tracking` | `LiveTrackingPage.jsx` |
| C10 | Start Service OTP | `c10_start_service_otp` | `/customer/bookings/:bookingId/start-otp` | `StartServiceOtpPage.jsx` |
| C11 | Service In Progress | `c11_service_in_progress` | `/customer/bookings/:bookingId/in-progress` | `ServiceInProgressPage.jsx` |
| C12 | Confirm Completion | `c12_confirm_completion` | `/customer/bookings/:bookingId/confirm-completion` | `ConfirmCompletionPage.jsx` |
| C13 | Rate & Review | `c13_rate_review` | `/customer/bookings/:bookingId/review` | `RateReviewPage.jsx` |
| C14 | Invoice | `c14_invoice` | `/customer/bookings/:bookingId/invoice` | `InvoicePage.jsx` |
| C15 | My Bookings | `c15_my_bookings` | `/customer/bookings` | `MyBookingsPage.jsx` |
| C16 | Cancel Booking | `c16_cancel_booking` | `/customer/bookings/:bookingId/cancel` | `CancelBookingPage.jsx` |
| C17 | Customer Profile | `c17_customer_profile` | `/customer/profile` | `CustomerProfilePage.jsx` |
| P1 | Provider Onboarding | `p1_provider_onboarding` | `/provider/onboarding` | `ProviderOnboardingPage.jsx` |
| P2 | Provider Home | `p2_provider_home` | `/provider` | `ProviderHomePage.jsx` |
| P3 | Incoming Request | `p3_incoming_request` | `/provider/requests` | `IncomingRequestPage.jsx` |
| P4 | Navigate to Location | `p4_navigate_to_location` | `/provider/jobs/:jobId/navigate` | `NavigateLocationPage.jsx` |
| P5 | Start Service OTP | `p5_start_service_otp` | `/provider/jobs/:jobId/start-otp` | `ProviderStartOtpPage.jsx` |
| P6 | Service Task (P6-A..P6-E) | `p6_a_hospital_appointment_task`, `p6_b_medicines_reports_task`, `p6_c_nurse_wound_dressing_task`, `p6_d_physiotherapy_task`, `p6_e_hourly_assistance_task` | `/provider/jobs/:jobId/task` | `ServiceTaskPage.jsx` |
| P7 | Complete Job | `p7_complete_job` | `/provider/jobs/:jobId/complete` | `CompleteJobPage.jsx` |
| P8 | Scheduled Jobs | `p8_scheduled_jobs` | `/provider/jobs` | `ScheduledJobsPage.jsx` |
| P9 | Earnings | `p9_earnings` | `/provider/earnings` | `ProviderEarningsPage.jsx` |
| P10 | Provider Profile | `p10_provider_profile` | `/provider/profile` | `ProviderProfilePage.jsx` |
| P11 | Cancel Job | `p11_cancel_job` | `/provider/jobs/:jobId/cancel` | `CancelJobPage.jsx` |
| V1 | Vendor Onboarding (V1-A..D) | `v1_a_business_details`, `v1_b_equipment_documents`, `v1_c_bank_details`, `v1_d_review_submit` | `/vendor/onboarding` | `VendorOnboardingPage.jsx` |
| V2 | Vendor Inventory (+V2-A/B) | `v2_vendor_inventory`, `v2_a_add_equipment`, `v2_b_edit_equipment` | `/vendor` | `VendorInventoryPage.jsx` |
| V3 | Incoming Request (+V3-A) | `v3_incoming_equipment_request`, `v3_a_orders_management` | `/vendor/orders` | `VendorOrdersPage.jsx` |
| V4 | Deliver Equipment (+V4-A/B) | `v4_deliver_equipment`, `v4_a_handover_verification`, `v4_b_delivery_successful` | `/vendor/orders/:orderId/deliver` | `DeliverEquipmentPage.jsx` |
| V5 | Collect Equipment (+V5-A..D) | `v5_collect_equipment`, `v5_a_collection_navigation`, `v5_b_equipment_condition_check`, `v5_c_damage_report`, `v5_d_collection_completed` | `/vendor/orders/:orderId/collect` | `CollectEquipmentPage.jsx` |
| V6 | Vendor Earnings (+V6-A/B) | `v6_vendor_earnings`, `v6_a_order_earnings_details`, `v6_b_payout_details` | `/vendor/earnings` | `VendorEarningsPage.jsx` |
| Extra | Vendor Account | `vendor_account` | `/vendor/account` | `VendorAccountPage.jsx` |
| Extra | Staff Login | — (Internal Demo Tool) | `/staff-login` | `StaffLoginPage.jsx` |
| Extra | Demo CRM Portal | — (Internal Demo Tool) | `/demo-crm` | `DemoCrmPage.jsx` |
| Extra | Demo Control Panel | — (Internal Demo Tool) | `/demo-control` | `DemoControlPage.jsx` |

