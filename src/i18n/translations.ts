// ملف الترجمات

export type Language = 'ar' | 'en';

export interface TranslationItem {
  ar: string;
  en: string;
}

export interface Translations {
  [key: string]: {
    [key: string]: TranslationItem | string;
  };
}

// الترجمات العربية والإنجليزية
export const translations: Translations = {
  // الترجمات العامة
  common: {
    alert: {
      ar: 'تنبيه',
      en: 'Alert'
    },
    appName: {
      ar: 'محطات نور خوي',
      en: 'Noor Khoy Stations'
    },
    loading: {
      ar: 'جاري التحميل...',
      en: 'Loading...'
    },
    save: {
      ar: 'حفظ',
      en: 'Save'
    },
    cancel: {
      ar: 'إلغاء',
      en: 'Cancel'
    },
    edit: {
      ar: 'تعديل',
      en: 'Edit'
    },
    delete: {
      ar: 'حذف',
      en: 'Delete'
    },
    add: {
      ar: 'إضافة',
      en: 'Add'
    },
    search: {
      ar: 'بحث',
      en: 'Search'
    },
    filter: {
      ar: 'تصفية',
      en: 'Filter'
    },
    yes: {
      ar: 'نعم',
      en: 'Yes'
    },
    no: {
      ar: 'لا',
      en: 'No'
    },
    confirm: {
      ar: 'تأكيد',
      en: 'Confirm'
    },
    back: {
      ar: 'رجوع',
      en: 'Back'
    },
    next: {
      ar: 'التالي',
      en: 'Next'
    },
    previous: {
      ar: 'السابق',
      en: 'Previous'
    },
    home: {
      ar: 'الصفحة الرئيسية',
      en: 'Home'
    },
    dashboard: {
      ar: 'لوحة التحكم',
      en: 'Dashboard'
    },
    profile: {
      ar: 'الملف الشخصي',
      en: 'Profile'
    },
    logout: {
      ar: 'تسجيل الخروج',
      en: 'Logout'
    },
    login: {
      ar: 'تسجيل الدخول',
      en: 'Login'
    },
    email: {
      ar: 'البريد الإلكتروني',
      en: 'Email'
    },
    password: {
      ar: 'كلمة المرور',
      en: 'Password'
    },
    name: {
      ar: 'الاسم',
      en: 'Name'
    },
    role: {
      ar: 'الدور',
      en: 'Role'
    },
    actions: {
      ar: 'الإجراءات',
      en: 'Actions'
    },
    status: {
      ar: 'الحالة',
      en: 'Status'
    },
    date: {
      ar: 'التاريخ',
      en: 'Date'
    },
    time: {
      ar: 'الوقت',
      en: 'Time'
    },
    description: {
      ar: 'الوصف',
      en: 'Description'
    },
    details: {
      ar: 'التفاصيل',
      en: 'Details'
    },
    settings: {
      ar: 'الإعدادات',
      en: 'Settings'
    },
    language: {
      ar: 'اللغة',
      en: 'Language'
    },
    arabic: {
      ar: 'العربية',
      en: 'Arabic'
    },
    english: {
      ar: 'الإنجليزية',
      en: 'English'
    },
    changeLanguage: {
      ar: 'تغيير اللغة',
      en: 'Change Language'
    },
    allRightsReserved: {
      ar: 'جميع الحقوق محفوظة',
      en: 'All rights reserved'
    }
  },

  // ترجمات الصفحة الرئيسية
  home: {
    welcome: {
      ar: 'مرحباً بك في محطات نور خوي',
      en: 'Welcome to Noor Khoy Stations'
    },

    description: {
      ar: 'نظام إدارة محطات الوقود',
      en: 'Fuel Station Management System'
    },
    loginButton: {
      ar: 'تسجيل الدخول للوحة التحكم',
      en: 'Login to Dashboard'
    },
    stationsCount: {
      ar: 'عدد المحطات',
      en: 'Stations Count'
    },
    searchPlaceholder: {
      ar: 'ابحث عن محطة...',
      en: 'Search for a station...'
    },
    loadingError: {
      ar: 'حدث خطأ أثناء تحميل بيانات المحطات',
      en: 'Error loading station data'
    },
    map: {
      ar: 'الخريطة',
      en: 'Map'
    },
    stationsList: {
      ar: 'قائمة المحطات',
      en: 'Stations List'
    },
    adminPanel: {
      ar: 'لوحة التحكم',
      en: 'Admin Panel'
    },
    realtimeUpdate: {
      ar: 'تحديث فوري',
      en: 'Real-time Update'
    },
    hours: {
      ar: 'ساعة',
      en: 'hours'
    },
    availableStations: {
      ar: 'المحطات المتاحة',
      en: 'Available Stations'
    },
    station: {
      ar: 'محطة',
      en: 'station'
    },
    browseStations: {
      ar: 'تصفح المحطات',
      en: 'Browse Stations'
    },
    exploreStations: {
      ar: 'استكشف المحطات',
      en: 'Explore Stations'
    }
  },

  // ترجمات لوحة التحكم
  dashboard: {
    title: {
      ar: 'لوحة تحكم محطات نور خوي',
      en: 'Noor Khoy Stations Dashboard'
    },
    subtitle: {
      ar: 'إدارة محطات الوقود',
      en: 'Fuel Station Management'
    },
    addStation: {
      ar: 'إضافة محطة جديدة',
      en: 'Add New Station'
    },
    editStation: {
      ar: 'تعديل المحطة',
      en: 'Edit Station'
    },
    deleteStation: {
      ar: 'حذف المحطة',
      en: 'Delete Station'
    },
    deleteConfirmationTitle: {
      ar: 'تأكيد حذف المحطة',
      en: 'Confirm Station Deletion'
    },
    deleteConfirmationDesc: {
      ar: 'هل أنت متأكد من رغبتك في حذف محطة "{name}"؟ هذا الإجراء لا يمكن التراجع عنه.',
      en: 'Are you sure you want to delete station "{name}"? This action cannot be undone.'
    },
    approvalNeededNote: {
      ar: '⚠️ ستحتاج إلى رقم اعتماد من المشرف لإتمام هذه العملية',
      en: '⚠️ You will need an approval code from a supervisor to complete this process'
    },
    deleteApprovalDesc: {
      ar: 'هذه العملية تتطلب رقم اعتماد من المشرف. سيتم حذف المحطة: {name}',
      en: 'This operation requires an approval code from a supervisor. The station will be deleted: {name}'
    },
    confirmDeleteBtn: {
      ar: 'نعم، حذف المحطة',
      en: 'Yes, Delete Station'
    },
    continueWithApprovalBtn: {
      ar: 'متابعة برقم الاعتماد',
      en: 'Continue with Approval Code'
    },
    cancel: {
      ar: 'إلغاء',
      en: 'Cancel'
    },
    stationName: {
      ar: 'اسم المحطة',
      en: 'Station Name'
    },
    region: {
      ar: 'المنطقة',
      en: 'Region'
    },
    subRegion: {
      ar: 'الموقع الفرعي',
      en: 'Sub-location'
    },
    location: {
      ar: 'الموقع',
      en: 'Location'
    },
    latitude: {
      ar: 'خط العرض',
      en: 'Latitude'
    },
    longitude: {
      ar: 'خط الطول',
      en: 'Longitude'
    },
    fuelTypes: {
      ar: 'أنواع الوقود',
      en: 'Fuel Types'
    },
    additionalInfo: {
      ar: 'معلومات إضافية',
      en: 'Additional Info'
    },
    stations: {
      ar: 'المحطات',
      en: 'Stations'
    },
    importExport: {
      ar: 'استيراد/تصدير',
      en: 'Import/Export'
    },
    analytics: {
      ar: 'التحليلات',
      en: 'Analytics'
    },
    comingSoon: {
      ar: 'قادم قريباً',
      en: 'Coming Soon'
    },
    analyticsDescription: {
      ar: 'سيتم إضافة ميزات تحليلية متقدمة في التحديث القادم',
      en: 'Advanced analytics features will be added in the next update'
    },
    deleteDuplicates: {
      ar: 'حذف المحطات المكررة',
      en: 'Delete Duplicate Stations'
    },
    managementTab: {
      ar: 'الإدارة',
      en: 'Management'
    },
    notificationsTab: {
      ar: 'الإشعارات',
      en: 'Notifications'
    },
    dataOperationsTab: {
      ar: 'عمليات البيانات',
      en: 'Data Operations'
    },
    usersSecurityTab: {
      ar: 'المستخدمين والأمان',
      en: 'Users & Security'
    },
    stationManagement: {
      ar: 'إدارة المحطات',
      en: 'Station Management'
    },
    stationManagementDesc: {
      ar: 'إدارة ومراقبة جميع محطات الوقود',
      en: 'Manage and monitor all gas stations'
    },
    addStationBtn: {
      ar: 'إضافة محطة',
      en: 'Add Station'
    },
    totalStations: {
      ar: 'إجمالي المحطات',
      en: 'Total Stations'
    },
    dataStatus: {
      ar: 'حالة البيانات',
      en: 'Data Status'
    },
    updated: {
      ar: 'محدث',
      en: 'Updated'
    },
    loadingStations: {
      ar: 'جاري تحميل بيانات المحطات...',
      en: 'Loading station data...'
    },
    duplicateStations: {
      ar: 'محطات مكررة',
      en: 'Duplicate Stations'
    },
    updating: {
      ar: 'جاري التحديث...',
      en: 'Updating...'
    },
    notifManagement: {
      ar: 'إدارة الإشعارات',
      en: 'Notification Management'
    },
    notifManagementDesc: {
      ar: 'إرسال وتتبع إشعارات FCM للمستخدمين',
      en: 'Send and track FCM notifications to users'
    },
    dataOpsDesc: {
      ar: 'أدوات ترحيل البيانات والذكاء الاصطناعي',
      en: 'Data migration and AI tools'
    },
    deleteDuplicatesTitle: {
      ar: 'حذف المكرر',
      en: 'Delete Duplicates'
    },
    deleteDuplicatesDesc: {
      ar: 'إزالة التكرارات',
      en: 'Remove duplicates'
    },
    dataMigration: {
      ar: 'ترحيل البيانات',
      en: 'Data Migration'
    },
    dataMigrationDesc: {
      ar: 'نقل البيانات',
      en: 'Data transfer'
    },
    usersSecurityDesc: {
      ar: 'إدارة المستخدمين وإعدادات الأمان',
      en: 'User management and security settings'
    },
    securityLogs: {
      ar: 'سجل الأمان',
      en: 'Security Logs'
    },
    approvalCodes: {
      ar: 'أرقام الاعتماد',
      en: 'Approval Codes'
    },
    regions: {
      ar: 'المناطق',
      en: 'Regions'
    },
    database: {
      ar: 'قواعد البيانات',
      en: 'Database'
    },
    feedbacks: {
      ar: 'التقييمات',
      en: 'Feedbacks'
    },
    systemTab: {
      ar: 'النظام والبيانات',
      en: 'System & Data'
    },
    addRegionBtn: {
      ar: 'إضافة منطقة',
      en: 'Add Region'
    },
    addCitySuccess: {
      ar: 'تمت الإضافة بنجاح',
      en: 'Added Successfully'
    },
    addCitySuccessDesc: {
      ar: 'تمت إضافة المنطقة بنجاح',
      en: 'Region added successfully'
    },
    addNewRegionTitle: {
      ar: 'إضافة منطقة جديدة',
      en: 'Add New Region'
    },
    addNewRegionDesc: {
      ar: 'أدخل تفاصيل المنطقة الجديدة. جميع الحقول مطلوبة.',
      en: 'Enter new region details. All fields are required.'
    },
    dbAddTitle: {
      ar: 'إضافة إلى قاعدة البيانات',
      en: 'Add to Database'
    },
    dbAddDesc: {
      ar: 'سيتم إضافة المنطقة الجديدة إلى قاعدة البيانات وستكون متاحة لجميع المستخدمين. يرجى التأكد من صحة البيانات قبل الإضافة.',
      en: 'The new region will be added to the database and will be available to all users. Please ensure data accuracy before adding.'
    },
    regionNameAr: {
      ar: 'اسم المنطقة (بالعربية)',
      en: 'Region Name (Arabic)'
    },
    regionNameEn: {
      ar: 'اسم المنطقة (بالإنجليزية)',
      en: 'Region Name (English)'
    },
    saudiBoundsError: {
      ar: 'يجب أن تكون الإحداثيات داخل حدود المملكة العربية السعودية',
      en: 'Coordinates must be within the borders of Saudi Arabia'
    },
    checkingDuplicates: {
      ar: 'جاري فحص التكرار...',
      en: 'Checking for duplicates...'
    },
    duplicateFound: {
      ar: 'تم العثور على منطقة مشابهة:',
      en: 'A similar region was found:'
    },
    noDuplicates: {
      ar: 'لا توجد مناطق مكررة',
      en: 'No duplicate regions'
    },
    addRegionToDb: {
      ar: 'إضافة المنطقة إلى قاعدة البيانات',
      en: 'Add Region to Database'
    },
    totalRegions: {
      ar: 'إجمالي المناطق',
      en: 'Total Regions'
    },
    totalRegionsDesc: {
      ar: 'العدد الكلي للمناطق المسجلة',
      en: 'Total number of registered regions'
    },
    arabicNames: {
      ar: 'الأسماء العربية',
      en: 'Arabic Names'
    },
    arabicNamesDesc: {
      ar: 'المناطق التي لها أسماء عربية',
      en: 'Regions with Arabic names'
    },
    englishNames: {
      ar: 'الأسماء الإنجليزية',
      en: 'English Names'
    },
    englishNamesDesc: {
      ar: 'المناطق التي لها أسماء إنجليزية',
      en: 'Regions with English names'
    },
    coverageRate: {
      ar: 'معدل التغطية',
      en: 'Coverage Rate'
    },
    coverageRateDesc: {
      ar: 'نسبة المناطق المكتملة البيانات',
      en: 'Percentage of regions with complete data'
    },
    geoCenter: {
      ar: 'المركز الجغرافي التقريبي',
      en: 'Approximate Geographic Center'
    },
    geoCenterDesc: {
      ar: 'المركز الجغرافي محسوب بناءً على متوسط إحداثيات جميع المناطق المسجلة',
      en: 'Geographic center calculated based on average coordinates of all registered regions'
    },
    addStationToDb: {
      ar: 'إضافة المحطة إلى قاعدة البيانات',
      en: 'Add Station to Database'
    },
    updateStationDesc: {
      ar: 'تحديث بيانات محطة الوقود',
      en: 'Update gas station details'
    },
    addStationDesc: {
      ar: 'أدخل تفاصيل محطة الوقود الجديدة',
      en: 'Enter new gas station details'
    },
    enterStationDetails: {
      ar: 'أدخل تفاصيل المحطة الجديدة. جميع الحقول مطلوبة.',
      en: 'Enter new station details. All fields are required.'
    },
    stationNameAr: {
      ar: 'اسم المحطة (بالعربية)',
      en: 'Station Name (Arabic)'
    },
    stationNameEn: {
      ar: 'اسم المحطة (بالإنجليزية)',
      en: 'Station Name (English)'
    },
    selectRegion: {
      ar: 'اختر المنطقة',
      en: 'Select Region'
    },
    heading: {
      ar: 'الاتجاه (بالدرجات)',
      en: 'Heading (Degrees)'
    },
    headingPlaceholder: {
      ar: 'مثال: 180 (للجهة المقابلة)',
      en: 'Example: 180 (opposite side)'
    },
    addSuccess: {
      ar: 'تمت الإضافة بنجاح',
      en: 'Added successfully'
    },
    updateSuccess: {
      ar: 'تم التحديث بنجاح',
      en: 'Updated successfully'
    },
    deleteSuccess: {
      ar: 'تم الحذف بنجاح',
      en: 'Deleted successfully'
    },
    errorAddingStation: {
      ar: 'حدث خطأ أثناء إضافة المحطة الجديدة',
      en: 'An error occurred while adding the new station'
    },
    errorUpdatingStation: {
      ar: 'حدث خطأ أثناء تحديث بيانات المحطة',
      en: 'An error occurred while updating station data'
    },
    errorDeletingStation: {
      ar: 'حدث خطأ أثناء حذف المحطة',
      en: 'An error occurred while deleting the station'
    },
    insufficientPermissions: {
      ar: 'ليس لديك صلاحيات كافية لتنفيذ هذه العملية.',
      en: 'You do not have sufficient permissions to perform this operation.'
    },
    approvalCodeRequired: {
      ar: 'مطلوب رقم اعتماد',
      en: 'Approval code required'
    },
    approvalCodeRequiredDesc: {
      ar: 'يجب الحصول على رقم اعتماد من المشرف لإتمام هذه العملية',
      en: 'You must obtain an approval code from a supervisor to complete this operation'
    },
    stationAddedSuccess: {
      ar: 'تمت إضافة محطة {name} بنجاح',
      en: 'Station {name} added successfully'
    },
    stationUpdatedSuccess: {
      ar: 'تم تحديث محطة {name} بنجاح',
      en: 'Station {name} updated successfully'
    },
    stationDeletedSuccess: {
      ar: 'تم حذف محطة {name} بنجاح',
      en: 'Station {name} deleted successfully'
    },
    noStations: {
      ar: 'لا توجد محطات مضافة',
      en: 'No stations added'
    },
    duplicateStationNote: {
      ar: 'محطة مكررة: يوجد محطة أخرى بنفس الاسم أو في نفس الموقع الجغرافي تقريبًا',
      en: 'Duplicate station: There is another station with the same name or approximately the same geographic location'
    },
    page: {
      ar: 'صفحة',
      en: 'Page'
    },
    of: {
      ar: 'من',
      en: 'of'
    },
    noResults: {
      ar: 'لا توجد نتائج مطابقة للبحث',
      en: 'No matching results found'
    },
    clickToFocus: {
      ar: '💡 اضغط على الأيقونة للتركيز على هذه المجموعة',
      en: '💡 Click the icon to focus on this set'
    },
    searchStations: {
      ar: 'بحث عن محطة...',
      en: 'Search for a station...'
    },
    duplicateRegionsWarning: {
      ar: 'تحذير: مناطق مكررة',
      en: 'Warning: Duplicate Regions'
    },
    duplicateGroupsFound: {
      ar: 'تم العثور على {groups} مجموعة تكرار تحتوي على {total} منطقة مكررة.',
      en: 'Found {groups} duplicate groups containing {total} duplicate regions.'
    },
    removeDuplicatesTip: {
      ar: 'يمكنك حذف التكرارات باستخدام زر الأيقونة بجانب كل منطقة مكررة.',
      en: 'You can remove duplicates using the icon next to each duplicate region.'
    },
    deleteAllDuplicates: {
      ar: 'حذف جميع التكرارات',
      en: 'Delete All Duplicates'
    },
    duplicatesDeletedSuccess: {
      ar: 'تم حذف التكرارات بنجاح',
      en: 'Duplicates deleted successfully'
    },
    duplicatesDeletedDesc: {
      ar: 'تم حذف {count} منطقة مكررة بنجاح',
      en: '{count} duplicate regions deleted successfully'
    },
    deleteRegionConfirmTitle: {
      ar: 'هل أنت متأكد من حذف هذه المنطقة؟',
      en: 'Are you sure you want to delete this region?'
    },
    deleteRegionConfirmDesc: {
      ar: 'سيتم حذف منطقة "{name}" نهائيًا من قاعدة البيانات. هذا الإجراء لا يمكن التراجع عنه.',
      en: 'Region "{name}" will be permanently deleted from the database. This action cannot be undone.'
    },
    regionDeletedSuccess: {
      ar: 'تم حذف المنطقة بنجاح',
      en: 'Region deleted successfully'
    },
    regionDeletedDesc: {
      ar: 'تم حذف منطقة {name} بنجاح',
      en: 'Region {name} deleted successfully'
    },
    duplicateBadge: {
      ar: 'مكرر',
      en: 'Duplicate'
    },
    editRegion: {
      ar: 'تعديل المنطقة',
      en: 'Edit Region'
    },
    deleteRegion: {
      ar: 'حذف المنطقة',
      en: 'Delete Region'
    },
    noRegionsToShow: {
      ar: 'لا توجد مناطق لعرضها',
      en: 'No regions to display'
    },
    customerFeedbacks: {
      ar: 'تقييمات العملاء',
      en: 'Customer Feedbacks'
    },
    feedbacksDesc: {
      ar: 'إدارة ومتابعة آراء العملاء حول محطات نور خوي والخدمات المقدمة',
      en: 'Manage and track customer feedback about Noor Khoy stations and provided services'
    },
    exportExcel: {
      ar: 'تصدير Excel',
      en: 'Export Excel'
    },
    totalFeedbacks: {
      ar: 'إجمالي التقييمات',
      en: 'Total Feedbacks'
    },
    averageRating: {
      ar: 'متوسط التقييم',
      en: 'Average Rating'
    },
    fiveStarRatings: {
      ar: 'تقييمات 5 نجوم',
      en: '5-Star Ratings'
    },
    searchFeedbacksPlaceholder: {
      ar: 'ابحث عن اسم العميل أو المدينة أو محتوى الاقتراح...',
      en: 'Search for customer name, city, or suggestion content...'
    },
    allRatings: {
      ar: 'كل التقييمات',
      en: 'All Ratings'
    },
    starsCount: {
      ar: '{count} نجوم',
      en: '{count} Stars'
    },
    fetchingFeedbacks: {
      ar: 'جاري جلب أحدث التقييمات...',
      en: 'Fetching latest feedbacks...'
    },
    noFeedbacks: {
      ar: 'لا توجد تقييمات',
      en: 'No feedbacks'
    },
    noFeedbacksMatches: {
      ar: 'لم نجد أي نتائج تطابق معايير البحث والفلترة الخاصة بك.',
      en: 'No results match your search and filter criteria.'
    },
    noFeedbacksYet: {
      ar: 'لم يتم استلام أي تقييمات من العملاء حتى الآن.',
      en: 'No feedbacks have been received from customers yet.'
    },
    resetFilters: {
      ar: 'إعادة تعيين الفلاتر',
      en: 'Reset Filters'
    },
    customer: {
      ar: 'العميل',
      en: 'Customer'
    },
    quality: {
      ar: 'الجودة',
      en: 'Quality'
    },
    app: {
      ar: 'التطبيق',
      en: 'App'
    },
    suggestion: {
      ar: 'الاقتراح',
      en: 'Suggestion'
    },
    smartLocation: {
      ar: 'الموقع الذكي',
      en: 'Smart Location'
    },
    noSuggestionText: {
      ar: 'لا يوجد نص',
      en: 'No text'
    },
    production: {
      ar: 'إنتاج',
      en: 'Production'
    },
    development: {
      ar: 'تطوير',
      en: 'Development'
    },
    coordinates: {
      ar: 'إحداثيات',
      en: 'Coordinates'
    },
    unknown: {
      ar: 'غير معروف',
      en: 'Unknown'
    },
    deleteFeedbackSuccess: {
      ar: 'تم حذف التقييم بنجاح',
      en: 'Feedback deleted successfully'
    },
    errorFetchingFeedbacks: {
      ar: 'حدث خطأ أثناء جلب التقييمات',
      en: 'Error fetching feedbacks'
    },
    errorDeletingFeedback: {
      ar: 'تعذر حذف التقييم',
      en: 'Could not delete feedback'
    },
    contactMessages: {
      ar: 'رسائل التواصل',
      en: 'Contact Messages'
    },
    totalMessages: {
      ar: '{count} رسالة إجمالاً',
      en: '{count} total messages'
    },
    refresh: {
      ar: 'تحديث',
      en: 'Refresh'
    },
    all: {
      ar: 'الكل',
      en: 'All'
    },
    newMsg: {
      ar: 'جديد',
      en: 'New'
    },
    read: {
      ar: 'مقروء',
      en: 'Read'
    },
    replied: {
      ar: 'تم الرد',
      en: 'Replied'
    },
    archived: {
      ar: 'أرشيف',
      en: 'Archived'
    },
    searchMessagesPlaceholder: {
      ar: 'بحث بالاسم أو البريد أو محتوى الرسالة...',
      en: 'Search by name, email, or message...'
    },
    loadingMessages: {
      ar: 'جاري تحميل الرسائل...',
      en: 'Loading messages...'
    },
    noMessages: {
      ar: 'لا توجد رسائل',
      en: 'No messages found'
    },
    messageTextLabel: {
      ar: 'نص الرسالة:',
      en: 'Message:'
    },
    markReplied: {
      ar: 'تم الرد',
      en: 'Mark Replied'
    },
    archive: {
      ar: 'أرشفة',
      en: 'Archive'
    },
    replyViaEmail: {
      ar: 'رد بالبريد',
      en: 'Reply via Email'
    },
    replySubject: {
      ar: 'رد على رسالتك - محطات نور',
      en: 'Reply to your message - Noor Stations'
    },
    errorLoadingMessages: {
      ar: 'خطأ في تحميل الرسائل',
      en: 'Error loading messages'
    },
    statusUpdated: {
      ar: 'تم تحديث الحالة',
      en: 'Status updated'
    },
    updateFailed: {
      ar: 'خطأ في التحديث',
      en: 'Update failed'
    },
    messageDeleted: {
      ar: 'تم حذف الرسالة',
      en: 'Message deleted'
    },
    deleteFailed: {
      ar: 'خطأ في الحذف',
      en: 'Delete failed'
    },
    unauthorized: {
      ar: 'غير مصرح لك',
      en: 'Unauthorized'
    },
    unauthorizedDesc: {
      ar: 'عذراً، هذه الصفحة مخصصة لمالك النظام فقط.',
      en: 'Sorry, this page is restricted to the system owner only.'
    },
    searchPlaceholder: {
      ar: 'بحث...',
      en: 'Search...'
    },
    filterAll: {
      ar: 'الكل',
      en: 'All'
    },
    filterActive: {
      ar: 'نشط (آخر 30 يوم)',
      en: 'Active (Last 30 days)'
    },
    filterInactive: {
      ar: 'غير نشط',
      en: 'Inactive'
    },
    addUser: {
      ar: 'إضافة مستخدم',
      en: 'Add User'
    },
    owner: {
      ar: 'مالك',
      en: 'Owner'
    },
    admin: {
      ar: 'مدير',
      en: 'Admin'
    },
    user: {
      ar: 'مستخدم',
      en: 'User'
    },
    resetPassword: {
      ar: 'إعادة تعيين كلمة المرور',
      en: 'Reset Password'
    },
    mainTitle: {
      ar: 'إدارة المستخدمين والصلاحيات',
      en: 'User Management & Permissions'
    },
    mainSubtitle: {
      ar: 'تحكم في حسابات مديري النظام وصلاحيات الوصول لكل منهم',
      en: 'Control admin accounts and their access permissions'
    },
    manageUsers: {
      ar: 'إدارة المستخدمين',
      en: 'Manage Users'
    },
    manageApprovalCodes: {
      ar: 'أرقام الاعتماد',
      en: 'Approval Codes'
    },
    online: {
      ar: 'متصل الآن',
      en: 'Online'
    },
    active: {
      ar: 'نشط',
      en: 'Active'
    },
    inactive: {
      ar: 'غير نشط',
      en: 'Inactive'
    },
    neverLoggedIn: {
      ar: 'لم يسجل دخول',
      en: 'Never logged in'
    },
    notLoggedInYet: {
      ar: 'لم يسجل الدخول بعد',
      en: 'Not logged in yet'
    },
    lastActivity: {
      ar: 'آخر نشاط:',
      en: 'Last activity:'
    },
    createdLabel: {
      ar: 'أنشئ:',
      en: 'Created:'
    },
    confirmDeleteUser: {
      ar: 'تأكيد حذف المستخدم',
      en: 'Confirm User Deletion'
    },
    deleteUserQuestion: {
      ar: 'هل أنت متأكد أنك تريد حذف هذا المستخدم؟',
      en: 'Are you sure you want to delete this user?'
    },
    cannotUndo: {
      ar: 'لا يمكن التراجع عن هذه العملية.',
      en: 'This action cannot be undone.'
    },
    detailedAdminPermissions: {
      ar: 'صلاحيات المدير بالتفصيل',
      en: 'Detailed Admin Permissions'
    },
    approvalRequired: {
      ar: 'مطلوب رقم اعتماد',
      en: 'Approval Code Required'
    },
    confirmUserUpdate: {
      ar: 'تأكيد تحديث بيانات المستخدم',
      en: 'Confirm User Update'
    },
    confirmPasswordReset: {
      ar: 'تأكيد إعادة تعيين كلمة المرور',
      en: 'Confirm Password Reset'
    },
    approvalUpdateDesc: {
      ar: 'تغيير كلمة المرور أو الأدوار يتطلب رقم اعتماد.',
      en: 'Changing password or roles requires an approval code.'
    },
    approvalResetDesc: {
      ar: 'إعادة تعيين كلمة المرور تتطلب رقم اعتماد.',
      en: 'Resetting password requires an approval code.'
    },
    stationDeletion: {
      ar: 'حذف محطة',
      en: 'Station Deletion'
    },
    userDeletion: {
      ar: 'حذف مستخدم',
      en: 'User Deletion'
    },
    userUpdate: {
      ar: 'تعديل بيانات مستخدم',
      en: 'User Update'
    },
    roleChange: {
      ar: 'تغيير صلاحيات',
      en: 'Role Change'
    },
    anyActionGlobal: {
      ar: 'أي إجراء (عام)',
      en: 'Any Action (Global)'
    },
    supervisor: {
      ar: 'المشرف',
      en: 'Supervisor'
    },
    authorizedUser: {
      ar: 'المستخدم المخول',
      en: 'Authorized User'
    },
    allUsers: {
      ar: 'جميع المستخدمين',
      en: 'All Users'
    },
    maxUses: {
      ar: 'أقصى عدد للاستخدام',
      en: 'Maximum Uses'
    },
    expirationDate: {
      ar: 'تاريخ الانتهاء',
      en: 'Expiration Date'
    },
    purpose: {
      ar: 'الغرض:',
      en: 'Purpose:'
    },
    noApprovalCodes: {
      ar: 'لا توجد أرقام اعتماد',
      en: 'No approval codes found'
    },
    approvalCodeCreated: {
      ar: 'تم إنشاء رقم الاعتماد',
      en: 'Approval code created'
    },
    copiedToClipboard: {
      ar: 'تم نسخ رقم الاعتماد إلى الحافظة',
      en: 'Code copied to clipboard'
    },
    expired: {
      ar: 'منتهي الصلاحية',
      en: 'Expired'
    },
    exhausted: {
      ar: 'مستنفد',
      en: 'Exhausted'
    },
    createApprovalCode: {
      ar: 'إنشاء رقم اعتماد جديد',
      en: 'Create New Approval Code'
    },
    selectSupervisor: {
      ar: 'اختر المشرف',
      en: 'Select Supervisor'
    },
    selectAuthorizedUser: {
      ar: 'اختر المستخدم المخول أو اتركه فارغاً للجميع',
      en: 'Select user or leave empty for all'
    },
    authorizedUserHint: {
      ar: 'إذا تم تحديد مستخدم معين، فقط هذا المستخدم يمكنه استخدام رقم الاعتماد (بالإضافة للمالكين والمشرفين)',
      en: 'If a user is selected, only that user can use the code (in addition to owners/admins)'
    },
    selectActionType: {
      ar: 'اختر نوع الإجراء',
      en: 'Select action type'
    },
    allowedActionType: {
      ar: 'نوع الإجراء المسموح به',
      en: 'Allowed Action Type'
    },
    adminSupervisorHint: {
      ar: 'بصفتك مشرفاً، يمكنك فقط إنشاء رموز لحذف المحطات.',
      en: 'As an admin, you can only create codes for station deletion.'
    },
    purposePlaceholder: {
      ar: 'وصف الغرض من رقم الاعتماد',
      en: 'Purpose of this approval code'
    },
    approvalCodeLabel: {
      ar: 'رقم الاعتماد',
      en: 'Approval Code'
    },
    actionTypeLabel: {
      ar: 'نوع الإجراء:',
      en: 'Action Type:'
    },
    lastLoginLabel: {
      ar: 'آخر تسجيل دخول',
      en: 'Last Login'
    },
    notLoggedInYetLabel: {
      ar: 'لم يسجل الدخول بعد',
      en: 'Not logged in yet'
    }
  },

  // ترجمات عمليات الاعتماد
  approval: {
    supervisorLabel: { ar: 'المشرف المسؤول', en: 'Responsible Supervisor' },
    selectSupervisorPlaceholder: { ar: 'اختر المشرف', en: 'Select Supervisor' },
    approvalCodeLabel: { ar: 'رقم الاعتماد', en: 'Approval Code' },
    approvalCodePlaceholder: { ar: 'أدخل رقم الاعتماد من 8 أرقام/حروف', en: 'Enter 8-digit/character code' },
    approvalCodeNote: { ar: 'يجب الحصول على رقم الاعتماد من المشرف المسؤول قبل تنفيذ هذه العملية', en: 'You must obtain the approval code from the responsible supervisor before performing this operation' },
    targetItemLabel: { ar: 'العنصر المستهدف:', en: 'Target Item:' },
    confirmAndExecuteBtn: { ar: 'تأكيد وتنفيذ', en: 'Confirm and Execute' },
    validating: { ar: 'جاري التحقق...', en: 'Validating...' },
    executing: { ar: 'جاري التنفيذ...', en: 'Executing...' },
    errorTitle: { ar: 'خطأ', en: 'Error' },
    enterApprovalCodeError: { ar: 'يرجى إدخال رقم الاعتماد', en: 'Please enter the approval code' },
    selectSupervisorError: { ar: 'يرجى اختيار المشرف', en: 'Please select a supervisor' },
    operationFailed: { ar: 'فشل العملية', en: 'Operation Failed' },
    confirmedTitle: { ar: 'تم التأكيد', en: 'Confirmed' },
    operationSuccess: { ar: 'تم تنفيذ العملية بنجاح', en: 'Operation executed successfully' },
    executionError: { ar: 'خطأ في التنفيذ', en: 'Execution Error' }
  },

  // ترجمات إدارة المستخدمين
  userManagement: {
    title: {
      ar: 'إدارة المستخدمين',
      en: 'User Management'
    },
    subtitle: {
      ar: 'إدارة حسابات المستخدمين والصلاحيات',
      en: 'Manage user accounts and permissions'
    },
    totalAccounts: { ar: 'إجمالي الحسابات', en: 'Total Accounts' },
    ownerAccounts: { ar: 'حسابات الملاك', en: 'Owner Accounts' },
    adminAccounts: { ar: 'المشرفين المعتمدين', en: 'Admin Accounts' },
    activeAccounts: { ar: 'الحسابات النشطة', en: 'Active Accounts' },
    addUser: { ar: 'إضافة مستخدم جديد', en: 'Add User' },
    editUser: { ar: 'تعديل مستخدم', en: 'Edit User' },
    deleteUser: { ar: 'حذف مستخدم', en: 'Delete User' },
    confirmDelete: { ar: 'تأكيد حذف المستخدم', en: 'Confirm User Deletion' },
    deleteWarning: { ar: 'سيؤدي هذا الإجراء إلى حذف المستخدم بشكل نهائي من النظام. لا يمكن التراجع عن هذا الإجراء.', en: 'This action will permanently delete the user from the system. This action cannot be undone.' },
    resetPassword: { ar: 'ضبط السر', en: 'Reset Password' },
    passwordReset: { ar: 'إعادة تعيين كلمة المرور', en: 'Password Reset' },
    changePassword: { ar: 'تغيير كلمة المرور', en: 'Change Password' },
    directPasswordChange: { ar: 'تغيير كلمة المرور مباشرة', en: 'Change password directly' },
    passwordResetNote: { ar: 'سيتم تغيير كلمة المرور مباشرة في النظام دون إرسال أي بريد إلكتروني.', en: 'The password will be changed directly in the system without sending any email.' },
    passwordResetEmailNote: { ar: 'سيتم إرسال بريد إلكتروني يحتوي على رابط لإعادة تعيين كلمة المرور.', en: 'An email with a password reset link will be sent.' },
    promoteToOwner: { ar: 'ترقية إلى مالك', en: 'Promote to Owner' },
    confirmPromoteTitle: { ar: 'تأكيد ترقية المستخدم إلى مالك', en: 'Confirm Promoting User to Owner' },
    promoteDescription: { ar: 'أنت على وشك منح حقوق المالك للمستخدم. هذا سيمنح المستخدم صلاحيات كاملة للنظام.', en: 'You are about to grant owner rights to the user. This will give the user full system permissions.' },
    enterPasswordToConfirm: { ar: 'أدخل كلمة المرور الخاصة بك للتأكيد', en: 'Enter your password to confirm' },
    confirmPromotion: { ar: 'تأكيد الترقية', en: 'Confirm Promotion' },
    sendResetLink: {
      ar: 'إرسال رابط إعادة التعيين',
      en: 'Send Reset Link'
    },
    passwordLinkSecureNote: {
      ar: 'هذه هي الطريقة الأكثر أمانًا لإعادة تعيين كلمة المرور.',
      en: 'This is the most secure way to reset the password.'
    },
    newPassword: {
      ar: 'كلمة المرور الجديدة',
      en: 'New Password'
    },
    confirmPassword: {
      ar: 'تأكيد كلمة المرور',
      en: 'Confirm Password'
    },
    passwordMismatch: {
      ar: 'كلمات المرور غير متطابقة',
      en: 'Passwords do not match'
    },
    owner: {
      ar: 'مالك',
      en: 'Owner'
    },
    admin: {
      ar: 'مدير',
      en: 'Admin'
    },
    user: {
      ar: 'مستخدم',
      en: 'User'
    },
    searchPlaceholder: {
      ar: 'ابحث عن مستخدم...',
      en: 'Search for user...'
    },
    filterAll: {
      ar: 'كل الحالات',
      en: 'All Statuses'
    },
    filterActive: {
      ar: 'نشط (آخر 30 يومًا)',
      en: 'Active (Last 30 days)'
    },
    filterInactive: {
      ar: 'غير نشط',
      en: 'Inactive'
    },
    manageUsers: {
      ar: 'إدارة المستخدمين',
      en: 'Manage Users'
    },
    manageApprovalCodes: {
      ar: 'إدارة أرقام الاعتماد',
      en: 'Manage Approval Codes'
    },
    unauthorized: {
      ar: 'غير مصرح',
      en: 'Unauthorized'
    },
    unauthorizedDesc: {
      ar: 'عذراً، ليس لديك صلاحية للوصول إلى هذه الصفحة',
      en: 'Sorry, you do not have permission to access this page'
    },
    mainTitle: {
      ar: 'إدارة المستخدمين',
      en: 'User Management'
    },
    mainSubtitle: {
      ar: 'إدارة حسابات المستخدمين والصلاحيات',
      en: 'Manage user accounts and permissions'
    }
  },


  // ترجمات الملف الشخصي
  profile: {
    title: {
      ar: 'الملف الشخصي',
      en: 'Profile'
    },
    subtitle: {
      ar: 'إدارة معلومات الحساب وكلمة المرور',
      en: 'Manage account information and password'
    },
    accountInfo: {
      ar: 'معلومات الحساب',
      en: 'Account Information'
    },
    changePassword: {
      ar: 'تغيير كلمة المرور',
      en: 'Change Password'
    },
    currentPassword: {
      ar: 'كلمة المرور الحالية',
      en: 'Current Password'
    },
    newPassword: {
      ar: 'كلمة المرور الجديدة',
      en: 'New Password'
    },
    confirmPassword: {
      ar: 'تأكيد كلمة المرور',
      en: 'Confirm Password'
    },
    updatePassword: {
      ar: 'تحديث كلمة المرور',
      en: 'Update Password'
    },
    passwordUpdated: {
      ar: 'تم تحديث كلمة المرور بنجاح',
      en: 'Password updated successfully'
    }
  },

  // ترجمات استيراد/تصدير
  importExport: {
    title: {
      ar: 'استيراد المحطات',
      en: 'Import Stations'
    },
    mainTitle: {
      ar: 'إدارة بيانات المحطات',
      en: 'Station Data Management'
    },
    mainSubtitle: {
      ar: 'استيراد وتصدير بيانات المحطات بكميات كبيرة',
      en: 'Bulk import and export station data'
    },
    importTab: {
      ar: 'استيراد البيانات',
      en: 'Import Data'
    },
    exportTab: {
      ar: 'تصدير البيانات',
      en: 'Export Data'
    },
    uploadArea: {
      ar: 'منطقة رفع الملفات',
      en: 'File Upload Area'
    },
    dragDropHint: {
      ar: 'قم بسحب وإفلات ملف Excel هنا أو انقر للاختيار من جهازك',
      en: 'Drag and drop an Excel file here or click to select from your device'
    },
    chooseExcelFile: {
      ar: 'اختر ملف Excel (.xlsx)',
      en: 'Choose Excel File (.xlsx)'
    },
    maxFileSize: {
      ar: 'الحد الأقصى للحجم: 5 ميجابايت • يدعم .xlsx فقط',
      en: 'Max size: 5MB • Supports .xlsx only'
    },
    fileReady: {
      ar: 'جاهز للاستيراد',
      en: 'Ready to Import'
    },
    processingData: {
      ar: 'جاري تحليل ومعالجة البيانات...',
      en: 'Analyzing and processing data...'
    },
    startImport: {
      ar: 'بدء عملية الاستيراد',
      en: 'Start Import Process'
    },
    importing: {
      ar: 'جاري المعالجة...',
      en: 'Processing...'
    },
    importCompleted: {
      ar: 'تقرير العملية المكتملة',
      en: 'Completed Operation Report'
    },
    successfullyAdded: {
      ar: 'تمت الإضافة بنجاح',
      en: 'Successfully Added'
    },
    failedImport: {
      ar: 'فشل الاستيراد',
      en: 'Failed Import'
    },
    errorLog: {
      ar: 'سجل الأخطاء والتنبيهات:',
      en: 'Error and Warning Log:'
    },
    templateTitle: {
      ar: 'قالب البيانات القياسي',
      en: 'Standard Data Template'
    },
    templateDescription: {
      ar: 'لضمان نجاح العملية، يرجى استخدام القالب الرسمي وتعبئة البيانات وفق التنسيق المحدد.',
      en: 'To ensure successful operation, please use the official template and fill in data according to the specified format.'
    },
    downloadExcelTemplate: {
      ar: 'تنزيل قالب Excel',
      en: 'Download Excel Template'
    },
    processingSettings: {
      ar: 'إعدادات المعالجة',
      en: 'Processing Settings'
    },
    allowDuplicatesLabel: {
      ar: 'السماح بالمحطات المكررة',
      en: 'Allow Duplicate Stations'
    },
    allowDuplicatesDesc: {
      ar: 'يزيد السرعة بتخطي الفحص، ولكنه قد ينشئ سجلات مكررة في قاعدة البيانات.',
      en: 'Increases speed by skipping validation, but may create duplicate records in the database.'
    },
    ignoreHeaderLabel: {
      ar: 'تجاهل صف العناوين',
      en: 'Ignore Header Row'
    },
    ignoreHeaderDesc: {
      ar: 'يعتبر الصف الأول صفاً وصفياً للعناوين ولا يقوم باستيراده كبيانات.',
      en: 'Treats the first row as descriptive headers and does not import it as data.'
    },
    requiredFieldsInfo: {
      ar: 'معلومات الحقول المطلوبة',
      en: 'Required Fields Information'
    },
    requiredFieldsDesc: {
      ar: 'يجب أن يحتوي الملف على الأعمدة التالية كحد أدنى:',
      en: 'The file must contain at least the following columns:'
    },
    requiredFieldsList: {
      ar: 'الاسم، المنطقة، الموقع الفرعي، خط العرض، خط الطول',
      en: 'Name, Region, Sub-location, Latitude, Longitude'
    },
    optionalFieldsNote: {
      ar: 'باقي الحقول اختيارية.',
      en: 'Other fields are optional.'
    },
    exportDatabaseTitle: {
      ar: 'تصدير قاعدة البيانات',
      en: 'Export Database'
    },
    exportDatabaseDesc: {
      ar: 'قم باستخراج نسخة كاملة من بيانات المحطات الحالية بصيغة Excel. الملف الناتج سيكون جاهزاً للتحليل أو إعادة الاستيراد.',
      en: 'Extract a complete copy of current station data in Excel format. The resulting file will be ready for analysis or re-import.'
    },
    fileType: {
      ar: 'نوع الملف',
      en: 'File Type'
    },
    excelFile: {
      ar: 'Microsoft Excel (.xlsx)',
      en: 'Microsoft Excel (.xlsx)'
    },
    includedData: {
      ar: 'البيانات المضمنة',
      en: 'Included Data'
    },
    allWithDetails: {
      ar: 'الكل (شامل التفاصيل)',
      en: 'All (including details)'
    },
    exportNow: {
      ar: 'تصدير البيانات الآن',
      en: 'Export Data Now'
    },
    preparingFile: {
      ar: 'جاري تجهيز الملف...',
      en: 'Preparing file...'
    },
    exportNote: {
      ar: 'قد تستغرق العملية بضع ثوانٍ حسب حجم قاعدة البيانات',
      en: 'The process may take a few seconds depending on database size'
    },
    fileTypeUnsupported: {
      ar: 'نوع الملف غير مدعوم',
      en: 'Unsupported File Type'
    },
    fileTypeUnsupportedDesc: {
      ar: 'يرجى اختيار ملف بصيغة .xlsx أو .xls',
      en: 'Please select a file in .xlsx or .xls format'
    },
    fileTooLarge: {
      ar: 'حجم الملف كبير جداً',
      en: 'File Too Large'
    },
    fileTooLargeDesc: {
      ar: 'يرجى اختيار ملف بحجم أقل من 5 ميجابايت',
      en: 'Please select a file smaller than 5 megabytes'
    },
    exportSuccess: {
      ar: 'تم التصدير بنجاح',
      en: 'Export Successful'
    },
    exportSuccessDesc: {
      ar: 'تم تصدير {count} محطة إلى ملف Excel',
      en: '{count} stations exported to Excel file'
    },
    exportError: {
      ar: 'خطأ في التصدير',
      en: 'Export Error'
    },
    exportErrorDesc: {
      ar: 'حدث خطأ أثناء تصدير البيانات',
      en: 'An error occurred while exporting data'
    },
    templateDownloadSuccess: {
      ar: 'تم تنزيل القالب بنجاح',
      en: 'Template Downloaded Successfully'
    },
    templateDownloadSuccessDesc: {
      ar: 'تم تنزيل قالب Excel للمحطات',
      en: 'Station Excel template downloaded'
    },
    templateDownloadError: {
      ar: 'خطأ في تنزيل القالب',
      en: 'Template Download Error'
    },
    templateDownloadErrorDesc: {
      ar: 'حدث خطأ أثناء تنزيل القالب',
      en: 'An error occurred while downloading the template'
    },
    importCompletedSuccess: {
      ar: 'اكتمل الاستيراد بنجاح',
      en: 'Import Completed Successfully'
    },
    importCompletedSuccessDesc: {
      ar: 'تمت إضافة {count} محطة بنجاح',
      en: '{count} stations added successfully'
    },
    importCompletedWithErrors: {
      ar: 'اكتمل الاستيراد مع بعض الأخطاء',
      en: 'Import Completed with Some Errors'
    },
    importCompletedWithErrorsDesc: {
      ar: 'تمت إضافة {success} محطة، وفشل {failed}',
      en: '{success} stations added, {failed} failed'
    },
    importError: {
      ar: 'خطأ في الاستيراد',
      en: 'Import Error'
    },
    description: {
      ar: 'قم بتنزيل القالب أدناه للتأكد من صحة تنسيق البيانات',
      en: 'Download the template below to ensure correct data format'
    },
    downloadTemplate: {
      ar: 'تنزيل قالب Excel',
      en: 'Download Excel Template'
    },
    uploadFile: {
      ar: 'تحميل ملف Excel',
      en: 'Upload Excel File'
    },
    chooseFile: {
      ar: 'اختر ملف',
      en: 'Choose File'
    },
    importButton: {
      ar: 'استيراد المحطات',
      en: 'Import Stations'
    },
    exportButton: {
      ar: 'تصدير المحطات',
      en: 'Export Stations'
    },
    importResults: {
      ar: 'نتائج الاستيراد',
      en: 'Import Results'
    },
    successCount: {
      ar: 'تم استيراد {count} محطة بنجاح',
      en: '{count} stations imported successfully'
    },
    failedCount: {
      ar: 'فشل استيراد {count} محطة',
      en: 'Failed to import {count} stations'
    },
    allowDuplicates: {
      ar: 'السماح بإضافة المحطات المكررة',
      en: 'Allow duplicate stations'
    },
    hasHeaderRow: {
      ar: 'الملف يحتوي على صف عناوين',
      en: 'File contains header row'
    },
    expectedFormat: {
      ar: 'تنسيق الملف المتوقع',
      en: 'Expected file format'
    },
    requiredField: {
      ar: 'حقل إلزامي',
      en: 'Required field'
    },
    optionalField: {
      ar: 'حقل اختياري',
      en: 'Optional field'
    }
  },

  // ترجمات تسجيل الدخول
  login: {
    title: {
      ar: 'تسجيل الدخول',
      en: 'Login'
    },
    subtitle: {
      ar: 'قم بتسجيل الدخول للوصول إلى لوحة التحكم',
      en: 'Sign in to access the dashboard'
    },
    loginTitle: {
      ar: 'تسجيل الدخول',
      en: 'Login'
    },
    loginSubtitle: {
      ar: 'أدخل بريدك الإلكتروني وكلمة المرور أدناه',
      en: 'Enter your email and password below'
    },
    pageTitle: {
      ar: 'لوحة تحكم محطات نور خوي',
      en: 'Noor Khoy Stations Dashboard'
    },
    pageSubtitle: {
      ar: 'مرحباً بعودتك! الرجاء تسجيل الدخول للمتابعة',
      en: 'Welcome back! Please login to continue'
    },
    emailPlaceholder: {
      ar: 'أدخل البريد الإلكتروني',
      en: 'Enter your email'
    },
    passwordPlaceholder: {
      ar: 'أدخل كلمة المرور',
      en: 'Enter your password'
    },
    loginButton: {
      ar: 'تسجيل الدخول',
      en: 'Login'
    },
    forgotPassword: {
      ar: 'نسيت كلمة المرور؟',
      en: 'Forgot password?'
    },
    invalidCredentials: {
      ar: 'بريد إلكتروني أو كلمة مرور غير صحيحة',
      en: 'Invalid email or password'
    },
    notAdmin: {
      ar: 'هذا الحساب لا يملك صلاحيات المشرف',
      en: 'This account does not have admin privileges'
    },
    checkingSession: {
      ar: 'جاري التحقق من الجلسة...',
      en: 'Checking session...'
    },
    error: {
      ar: 'خطأ في البيانات',
      en: 'Input Error'
    },
    enterCredentials: {
      ar: 'الرجاء إدخال البريد الإلكتروني وكلمة المرور',
      en: 'Please enter your email and password'
    },
    loginError: {
      ar: 'خطأ في تسجيل الدخول',
      en: 'Login Error'
    },
    loginSuccess: {
      ar: 'تم تسجيل الدخول بنجاح',
      en: 'Login Successful'
    },
    redirecting: {
      ar: 'جاري تحويلك إلى لوحة التحكم',
      en: 'Redirecting to dashboard'
    },
    loggingIn: {
      ar: 'جاري تسجيل الدخول...',
      en: 'Logging in...'
    },
    testAccounts: {
      ar: 'حسابات للاختبار:',
      en: 'Test accounts:'
    },
    testAccountsHint: {
      ar: 'للتجربة استخدم أي من الحسابات التالية: admin@example.com أو user@example.com (كلمة المرور: password)',
      en: 'For testing, use: admin@example.com or user@example.com (password: password)'
    },
    showPassword: { ar: 'إظهار كلمة المرور', en: 'Show password' },
  }
};

