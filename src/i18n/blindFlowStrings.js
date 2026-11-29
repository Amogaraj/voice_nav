export const BLIND_FLOW_STRINGS = {
  en: {
    welcomeGreeting:
      'Welcome to VoicePath. I can help you navigate to your destination. Press the microphone button and tell me where you want to go.',
    hearWelcomeBtn: 'Hear Welcome Instructions',
    setupTitle: 'VoicePath First-Time Setup',
    setupSubtitle: 'Choose your spoken language to begin.',
    browserSuggestion: (langName) =>
      `Your browser suggests ${langName}. Please choose English, Tamil, Hindi, or Malayalam by pressing a button or tapping the microphone to speak your language.`,
    setupPermissionsInfo:
      'Permission guide: VoicePath will ask for microphone access when you press the microphone button, and GPS location access when you confirm a destination. VoicePath supports walking but never replaces a white cane, guide dog, or awareness of hazards.',
    setupMicLabel: 'Tap to Speak Language (English, Tamil, Hindi, or Malayalam)',
    changeLanguageBtn: 'Change Language',
    foundSingleConfirm: (place, dist) =>
      `I found ${place}${dist ? `, ${dist} away` : ''}. Is this your destination? Say yes to start, or no to try another match.`,
    foundNextConfirm: (place, dist) =>
      `Next option: ${place}${dist ? `, ${dist} away` : ''}. Is this your destination? Say yes to start, or no to speak again.`,
    checkingGpsForNav: (destName) =>
      `I found ${destName}. Now let me find your current location. Please allow location access if requested.`,
    gpsRetryingInaccurate:
      'Your current location is not accurate enough. I am trying again.',
    gpsDetectedCalculating:
      'Your current location has been detected. I am calculating your walking route.',
    gpsCannotDetermineAskStart: (destName, accuracy) =>
      `${
        accuracy ? `Your current GPS accuracy is ±${Math.round(accuracy)} meters, which is not accurate enough. ` : 'I cannot determine your current location. '
      }Your destination ${destName} is saved. Would you like to tell me your starting location instead?`,
    manualStartNotice:
      'Route preview using a manual starting location. Live turn-by-turn GPS updates and off-route detection require an actual GPS signal.',
    manualStartReadyPrompt: (startName, destName, dist, mins, firstStep) =>
      `Your walking route from ${startName} to ${destName} is ready. Total distance is ${dist}, about ${mins}. Note: because a manual starting place is used, live GPS movement tracking is not active. ${firstStep}`,
    speakStartLocationBtn: 'Speak starting location',
    typeStartLabel: 'Or type your starting location (e.g., Gandhipuram, Anna Nagar):',
    typeStartPlaceholder: 'Enter starting landmark or area...',
    findRouteFromStartBtn: 'Calculate Walking Route',
    savedDestinationLabel: 'Saved destination:',
    manualStartNoResults: (q) => `Could not find starting location "${q}". Please try another landmark or street name.`,
    nextStepBtn: 'Next direction',
    prevStepBtn: 'Previous direction',
    routeProviderUnsupported:
      'Unable to calculate a pedestrian walking route between these locations. The walking routing service could not find a pedestrian path or is unavailable.',
    manualWhereAmI: (startName, remDist) =>
      `You selected ${startName} as your manual starting location.${remDist ? ` Remaining walking distance to your destination is ${remDist}.` : ''} Live GPS tracking is not active.`,
    approachingAnnouncement: (name) => `Your destination, ${name}, is approaching.`,
    confirmFoundYesBtn: 'Yes, Start Navigation',
    confirmFoundNoBtn: 'No, Try Another',
    emergencyStopBtn: 'Stop Navigation',
    typeFallbackToggleBtn: 'Type Destination Instead',
    navStatusActive: 'Walking Navigation Active',
    navStatusCheckingGps: 'Checking Current Location...',
    navStatusPaused: 'Navigation Paused — Waiting for Reliable GPS',
    navHelpHint:
      'Voice commands: Where am I, Repeat direction, How far is the next turn, How far is my destination, Continue navigation, Stop navigation, or Help.',
  },

  ta: {
    welcomeGreeting:
      'VoicePath-க்கு வரவேற்கிறோம். உங்கள் இலக்கிற்கு வழிகாட்ட நான் உதவுவேன். மைக்ரோஃபோன் பொத்தானை அழுத்தி நீங்கள் எங்கு செல்ல வேண்டும் என்று சொல்லுங்கள்.',
    hearWelcomeBtn: 'வரவேற்பு வழிகாட்டியைக் கேள்',
    setupTitle: 'VoicePath முதல் முறை அமைப்பு',
    setupSubtitle: 'தொடங்க உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்.',
    browserSuggestion: (langName) =>
      `உங்கள் உலாவி ${langName} மொழியைப் பரிந்துரைக்கிறது. ஆங்கிலம், தமிழ், இந்தி அல்லது மலையாளம் என்பதைத் தேர்ந்தெடுக்கவும்.`,
    setupPermissionsInfo:
      'அனுமதி தகவல்: நீங்கள் மைக்ரோஃபோனை அழுத்தும்போது மைக்ரோஃபோன் அனுமதியும், இலக்கை உறுதிப்படுத்தியதும் GPS அனுமதியும் கேட்கப்படும். இது வெள்ளைக் கோல் அல்லது வழிகாட்டி நாய்க்கு மாற்றல்ல.',
    setupMicLabel: 'மொழியைக் கூறத் தட்டவும்',
    changeLanguageBtn: 'மொழியை மாற்று',
    foundSingleConfirm: (place, dist) =>
      `${place}${dist ? `, ${dist} தொலைவில்` : ''} கிடைத்தது. இது உங்கள் இலக்கா? தொடங்க "ஆம்" அல்லது மாற்ற "இல்லை" எனக் கூறவும்.`,
    foundNextConfirm: (place, dist) =>
      `அடுத்த இடம்: ${place}${dist ? `, ${dist} தொலைவில்` : ''}. இது உங்கள் இலக்கா? ஆம் அல்லது இல்லை எனக் கூறவும்.`,
    checkingGpsForNav: (destName) =>
      `${destName} கிடைத்தது. இப்போது உங்கள் தற்போதைய இடத்தைக் கண்டறிகிறேன். இட அனுமதி கேட்டால் அனுமதிக்கவும்.`,
    gpsRetryingInaccurate:
      'உங்கள் தற்போதைய இடம் போதிய துல்லியமாக இல்லை. மீண்டும் முயற்சிக்கிறேன்.',
    gpsDetectedCalculating:
      'உங்கள் தற்போதைய இடம் கண்டறியப்பட்டது. நடைபயணப் பாதையைக் கணக்கிடுகிறேன்.',
    gpsCannotDetermineAskStart: (destName, accuracy) =>
      `${
        accuracy ? `உங்கள் GPS துல்லியம் ±${Math.round(accuracy)} மீட்டர் மட்டுமே உள்ளது. ` : 'உங்கள் தற்போதைய இடத்தைக் கண்டறிய முடியவில்லை. '
      }உங்கள் இலக்கு ${destName} சேமிக்கப்பட்டுள்ளது. உங்கள் தொடக்க இடத்தைக் கூறுகிறீர்களா?`,
    manualStartNotice:
      'நீங்கள் உள்ளிட்ட தொடக்க இடத்திலிருந்து பாதை காட்டப்படுகிறது. நேரடி GPS வழிகாட்டுதலுக்கு உண்மையான GPS சிக்னல் தேவை.',
    manualStartReadyPrompt: (startName, destName, dist, mins, firstStep) =>
      `${startName}-லிருந்து ${destName} செல்லும் நடைபாதை தயார். மொத்த தூரம் ${dist}, சுமார் ${mins}. குறிப்பு: கையால் தொடக்க இடம் வழங்கப்பட்டதால் நேரடி GPS கண்காணிப்பு இயக்கத்தில் இல்லை. ${firstStep}`,
    speakStartLocationBtn: 'தொடக்க இடத்தைக் கூறு',
    typeStartLabel: 'அல்லது தொடக்க இடத்தைத் தட்டச்சு செய்யவும்:',
    typeStartPlaceholder: 'தொடக்க இடம் அல்லது தெரு பெயர்...',
    findRouteFromStartBtn: 'நடைபாதையைக் கணக்கிடு',
    savedDestinationLabel: 'சேமிக்கப்பட்ட இலக்கு:',
    manualStartNoResults: (q) => `"${q}" என்ற தொடக்க இடம் கிடைக்கவில்லை. வேறு பெயரைக் கூறவும்.`,
    nextStepBtn: 'அடுத்த வழி',
    prevStepBtn: 'முந்தைய வழி',
    routeProviderUnsupported:
      'இந்த இடங்களுக்கு இடையே நடைபயணப் பாதையைக் கணக்கிட முடியவில்லை.',
    manualWhereAmI: (startName, remDist) =>
      `நீங்கள் ${startName} இடத்தைத் தொடக்க இடமாகத் தேர்ந்தெடுத்துள்ளீர்கள்.${remDist ? ` இலக்கிற்கு ${remDist} தூரம் உள்ளது.` : ''}`,
    approachingAnnouncement: (name) => `உங்கள் இலக்கு ${name} அருகில் உள்ளது.`,
    confirmFoundYesBtn: 'ஆம், வழிகாட்டுதலைத் தொடங்கு',
    confirmFoundNoBtn: 'இல்லை, வேறு முயற்சி',
    emergencyStopBtn: 'வழிகாட்டுதலை நிறுத்து',
    typeFallbackToggleBtn: 'பதிலாக தட்டச்சு செய்',
    navStatusActive: 'நடைபயண வழிகாட்டுதல் இயக்கத்தில்',
    navStatusCheckingGps: 'தற்போதைய இடத்தைச் சரிபார்க்கிறது...',
    navStatusPaused: 'நம்பகமான GPS சிக்னலுக்காக இடைநிறுத்தப்பட்டது',
    navHelpHint:
      'குரல் கட்டளைகள்: நான் எங்கே இருக்கிறேன், மீண்டும் கூறு, அடுத்த திருப்பம், எவ்வளவு தூரம், தொடர், நிறுத்து, அல்லது உதவி.',
  },

  hi: {
    welcomeGreeting:
      'VoicePath में आपका स्वागत है। मैं आपको आपके गंतव्य तक पहुँचने में मदद कर सकता हूँ। माइक्रोफ़ोन बटन दबाएं और बताएं कि आप कहाँ जाना चाहते हैं।',
    hearWelcomeBtn: 'स्वागत निर्देश सुनें',
    setupTitle: 'VoicePath पहली बार सेटअप',
    setupSubtitle: 'शुरू करने के लिए अपनी भाषा चुनें।',
    browserSuggestion: (langName) =>
      `आपका ब्राउज़र ${langName} भाषा का सुझाव देता है। कृपया अंग्रेज़ी, तमिल, हिंदी या मलयालम चुनें।`,
    setupPermissionsInfo:
      'अनुमति जानकारी: जब आप माइक्रोफ़ोन दबाएंगे तो माइक्रोफ़ोन अनुमति और गंतव्य की पुष्टि के बाद GPS अनुमति मांगी जाएगी। यह सफेद छड़ी या गाइड डॉग का विकल्प नहीं है।',
    setupMicLabel: 'भाषा बोलने के लिए टैप करें',
    changeLanguageBtn: 'भाषा बदलें',
    foundSingleConfirm: (place, dist) =>
      `मुझे ${place}${dist ? `, ${dist} दूर` : ''} मिला। क्या यही आपका गंतव्य है? शुरू करने के लिए "हाँ" या बदलने के लिए "नहीं" कहें।`,
    foundNextConfirm: (place, dist) =>
      `अगला विकल्प: ${place}${dist ? `, ${dist} दूर` : ''}। क्या यही आपका गंतव्य है? हाँ या नहीं कहें।`,
    checkingGpsForNav: (destName) =>
      `मुझे ${destName} मिल गया। अब मैं आपका वर्तमान स्थान ढूंढ रहा हूँ। पूछे जाने पर लोकेशन अनुमति दें।`,
    gpsRetryingInaccurate:
      'आपका वर्तमान स्थान पर्याप्त सटीक नहीं है। मैं फिर से प्रयास कर रहा हूँ।',
    gpsDetectedCalculating:
      'आपका वर्तमान स्थान मिल गया है। मैं पैदल रास्ता बना रहा हूँ।',
    gpsCannotDetermineAskStart: (destName, accuracy) =>
      `${
        accuracy ? `आपका GPS ±${Math.round(accuracy)} मीटर सटीक है, जो पैदल चलने के लिए पर्याप्त नहीं है। ` : 'मैं आपका वर्तमान स्थान पता नहीं लगा सका। '
      }आपका गंतव्य ${destName} सुरक्षित है। क्या आप अपना प्रारंभिक स्थान बताना चाहेंगे?`,
    manualStartNotice:
      'मैनुअल प्रारंभिक स्थान से रास्ता दिखाया जा रहा है। लाइव GPS नेविगेशन के लिए वास्तविक GPS सिग्नल आवश्यक है।',
    manualStartReadyPrompt: (startName, destName, dist, mins, firstStep) =>
      `${startName} से ${destName} का पैदल रास्ता तैयार है। कुल दूरी ${dist}, लगभग ${mins}। ध्यान दें: मैनुअल प्रारंभिक स्थान के कारण लाइव GPS ट्रैकिंग सक्रिय नहीं है। ${firstStep}`,
    speakStartLocationBtn: 'प्रारंभिक स्थान बोलें',
    typeStartLabel: 'या अपना प्रारंभिक स्थान टाइप करें:',
    typeStartPlaceholder: 'प्रारंभिक स्थान या सड़क लिखें...',
    findRouteFromStartBtn: 'पैदल रास्ता बनाएं',
    savedDestinationLabel: 'सुरक्षित गंतव्य:',
    manualStartNoResults: (q) => `प्रारंभिक स्थान "${q}" नहीं मिला। कृपया कोई अन्य नाम बोलें।`,
    nextStepBtn: 'अगला निर्देश',
    prevStepBtn: 'पिछला निर्देश',
    routeProviderUnsupported:
      'इन स्थानों के बीच पैदल चलने का रास्ता उपलब्ध नहीं है या रूटिंग सेवा असफल रही।',
    manualWhereAmI: (startName, remDist) =>
      `आपने ${startName} को प्रारंभिक स्थान चुना है।${remDist ? ` गंतव्य तक ${remDist} शेष है।` : ''}`,
    approachingAnnouncement: (name) => `आपका गंतव्य ${name} पास आ गया है।`,
    confirmFoundYesBtn: 'हाँ, नेविगेशन शुरू करें',
    confirmFoundNoBtn: 'नहीं, दूसरा चुनें',
    emergencyStopBtn: 'नेविगेशन रोकें',
    typeFallbackToggleBtn: 'इसके बजाय टाइप करें',
    navStatusActive: 'पैदल नेविगेशन चालू है',
    navStatusCheckingGps: 'वर्तमान स्थान जांच रहा है...',
    navStatusPaused: 'विश्वसनीय GPS के लिए नेविगेशन रुका हुआ है',
    navHelpHint:
      'वॉइस कमांड: मैं कहाँ हूँ, दिशा दोहराएं, अगला मोड़, कितनी दूर है, जारी रखें, रोकें, या मदद।',
  },

  ml: {
    welcomeGreeting:
      'VoicePath-ലേക്ക് സ്വാഗതം. നിങ്ങളുടെ ലക്ഷ്യസ്ഥാനത്ത് എത്താൻ ഞാൻ സഹായിക്കാം. മൈക്രോഫോൺ ബട്ടൺ അമർത്തി നിങ്ങൾ എവിടേക്കാണ് പോകേണ്ടതെന്ന് പറയുക.',
    hearWelcomeBtn: 'സ്വാഗത നിർദ്ദേശങ്ങൾ കേൾക്കുക',
    setupTitle: 'VoicePath ആദ്യ സജ്ജീകരണം',
    setupSubtitle: 'ആരംഭിക്കാൻ നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക.',
    browserSuggestion: (langName) =>
      `നിങ്ങളുടെ ബ്രൗസർ ${langName} നിർദ്ദേശിക്കുന്നു. ഇംഗ്ലീഷ്, തമിഴ്, ഹിന്ദി, അല്ലെങ്കിൽ മലയാളം തിരഞ്ഞെടുക്കുക.`,
    setupPermissionsInfo:
      'അനുമതി വിവരണം: മൈക്രോഫോൺ അമർത്തുമ്പോൾ മൈക്രോഫോൺ അനുമതിയും ലക്ഷ്യസ്ഥാനം സ്ഥിരീകരിക്കുമ്പോൾ GPS അനുമതിയും ചോദിക്കും. ഇത് വെള്ള വടിക്കോ ഗൈഡ് ഡോഗിനോ പകരമല്ല.',
    setupMicLabel: 'ഭാഷ പറയാൻ ടാപ്പ് ചെയ്യുക',
    changeLanguageBtn: 'ഭാഷ മാറ്റുക',
    foundSingleConfirm: (place, dist) =>
      `${place}${dist ? `, ${dist} അകലെ` : ''} കണ്ടെത്തി. ഇതാണോ നിങ്ങളുടെ ലക്ഷ്യസ്ഥാനം? തുടങ്ങാൻ "അതെ" അല്ലെങ്കിൽ മാറ്റാൻ "അല്ല" എന്ന് പറയുക.`,
    foundNextConfirm: (place, dist) =>
      `അടുത്ത സ്ഥലം: ${place}${dist ? `, ${dist} അകലെ` : ''}. ഇതാണോ നിങ്ങളുടെ ലക്ഷ്യസ്ഥാനം? അതെ അല്ലെങ്കിൽ അല്ല എന്ന് പറയുക.`,
    checkingGpsForNav: (destName) =>
      `${destName} കണ്ടെത്തി. ഇനി നിങ്ങളുടെ നിലവിലെ സ്ഥാനം കണ്ടെത്താം. ചോദിച്ചാൽ ലൊക്കേഷൻ അനുമതി നൽകുക.`,
    gpsRetryingInaccurate:
      'നിങ്ങളുടെ നിലവിലെ സ്ഥാനം കൃത്യമല്ല. വീണ്ടും ശ്രമിക്കുന്നു.',
    gpsDetectedCalculating:
      'നിങ്ങളുടെ നിലവിലെ സ്ഥാനം കണ്ടെത്തി. നടത്ത വഴി കണക്കാക്കുന്നു.',
    gpsCannotDetermineAskStart: (destName, accuracy) =>
      `${
        accuracy ? `നിലവിലെ GPS കൃത്യത ±${Math.round(accuracy)} മീറ്ററാണ്, ഇത് കൃത്യമല്ല. ` : 'നിങ്ങളുടെ നിലവിലെ സ്ഥാനം കണ്ടെത്താനായില്ല. '
      }ലക്ഷ്യസ്ഥാനം ${destName} സംരക്ഷിച്ചിട്ടുണ്ട്. നിങ്ങളുടെ ആരംഭ സ്ഥലം പറയാമോ?`,
    manualStartNotice:
      'നിങ്ങൾ നൽകിയ ആരംഭ സ്ഥലത്ത് നിന്നുള്ള വഴിയാണ് കാണിക്കുന്നത്. തത്സമയ GPS നിർദ്ദേശങ്ങൾക്ക് യഥാർത്ഥ GPS സിഗ്നൽ ആവശ്യമാണ്.',
    manualStartReadyPrompt: (startName, destName, dist, mins, firstStep) =>
      `${startName}-ൽ നിന്ന് ${destName}-ലേക്കുള്ള നടത്ത വഴി തയ്യാറാണ്. ആകെ ദൂരം ${dist}, ഏകദേശം ${mins}. ശ്രദ്ധിക്കുക: ആരംഭ സ്ഥലം സ്വയം നൽകിയതിനാൽ തത്സമയ GPS ട്രാക്കിംഗ് സജീവമല്ല. ${firstStep}`,
    speakStartLocationBtn: 'ആരംഭ സ്ഥലം പറയുക',
    typeStartLabel: 'അല്ലെങ്കിൽ ആരംഭ സ്ഥലം ടൈപ്പ് ചെയ്യുക:',
    typeStartPlaceholder: 'ആരംഭ സ്ഥലം അല്ലെങ്കിൽ തെരുവ്...',
    findRouteFromStartBtn: 'നടത്ത വഴി കണക്കാക്കുക',
    savedDestinationLabel: 'സംരക്ഷിച്ച ലക്ഷ്യസ്ഥാനം:',
    manualStartNoResults: (q) => `ആരംഭ സ്ഥലം "${q}" കണ്ടെത്താനായില്ല. മറ്റൊന്ന് ശ്രമിക്കുക.`,
    nextStepBtn: 'അടുത്ത നിർദ്ദേശം',
    prevStepBtn: 'മുമ്പത്തെ നിർദ്ദേശം',
    routeProviderUnsupported:
      'ഈ സ്ഥലങ്ങൾക്കിടയിൽ കാൽനട വഴി കണക്കാക്കാൻ കഴിഞ്ഞില്ല.',
    manualWhereAmI: (startName, remDist) =>
      `നിങ്ങൾ ${startName} ആരംഭ സ്ഥലമായി തിരഞ്ഞെടുത്തു.${remDist ? ` ലക്ഷ്യസ്ഥാനത്തേക്ക് ${remDist} ബാക്കിയുണ്ട്.` : ''}`,
    approachingAnnouncement: (name) => `നിങ്ങളുടെ ലക്ഷ്യസ്ഥാനമായ ${name} അടുത്തെത്തി.`,
    confirmFoundYesBtn: 'അതെ, നാവിഗേഷൻ തുടങ്ങുക',
    confirmFoundNoBtn: 'അല്ല, മറ്റൊന്ന് ശ്രമിക്കുക',
    emergencyStopBtn: 'നാവിഗേഷൻ നിർത്തുക',
    typeFallbackToggleBtn: 'പകരം ടൈപ്പ് ചെയ്യുക',
    navStatusActive: 'വഴികാട്ടി സജീവമാണ്',
    navStatusCheckingGps: 'നിലവിലെ സ്ഥാനം പരിശോധിക്കുന്നു...',
    navStatusPaused: 'വിശ്വസനീയമായ GPS-നായി താൽക്കാലികമായി നിർത്തി',
    navHelpHint:
      'ശബ്ദ കമാൻഡുകൾ: ഞാൻ എവിടെയാണ്, ആവർത്തിക്കുക, അടുത്ത തിരിവ്, എത്ര ദൂരെയാണ്, തുടരുക, നിർത്തുക, അല്ലെങ്കിൽ സഹായം.',
  },
};
