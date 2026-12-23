import { useEffect } from 'react';

/**
 * مكون تنظيف رسائل الترحيب القديمة
 * يقوم بحذف جميع الرسائل والإشعارات القديمة من DOM و localStorage
 */
const WelcomeCleanup: React.FC = () => {
  useEffect(() => {
    const cleanupOldWelcomeMessages = () => {
      // 1. تنظيف localStorage
      const oldKeys = [
        'map-welcome-seen',
        'welcome-message-seen',
        'welcome_shown',
        'map_welcome_shown',
        'stations_welcome_shown',
        'first_visit_welcome',
        'app_welcome_message',
        'welcome-toast-shown',
        'map-intro-shown',
        'stations-intro-shown',
        'app-intro-message',
        'first-time-user',
        'welcome-dialog-shown',
        'intro-message-seen',
        'welcome-notification-shown',
        'map-welcome-toast',
        'stations-welcome-toast'
      ];

      oldKeys.forEach(key => {
        localStorage.removeItem(key);
      });

      // 2. تنظيف DOM من الرسائل القديمة
      const cleanupDOM = () => {
        try {
          // البحث عن جميع العناصر المحتملة
          const selectors = [
            '[data-sonner-toast]',
            '[data-toast]',
            '.toast',
            '.notification',
            '.alert',
            '.snackbar',
            '.fixed',
            '.absolute',
            '[role="alert"]',
            '[role="status"]',
            '.welcome-message',
            '.intro-message'
          ];

          selectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
              const text = element.textContent || '';
              const innerHTML = element.innerHTML || '';
              
              // البحث عن النصوص المحددة
              const welcomeTexts = [
                'مرحباً بك في خريطة المحطات',
                'Welcome to the Stations Map',
                'مرحباً بك في محطات',
                'Welcome to Stations',
                'أهلاً وسهلاً بك',
                'مرحبا بك'
              ];

              const hasWelcomeText = welcomeTexts.some(welcomeText => 
                text.includes(welcomeText) || innerHTML.includes(welcomeText)
              );

              if (hasWelcomeText) {
                // التحقق من أن هذا ليس مكون الترحيب الجديد
                if (!element.closest('[data-welcome-component="noor-welcome"]')) {
                  element.remove();
                  console.log('🧹 تم حذف رسالة ترحيب قديمة:', text.substring(0, 50));
                }
              }
            });
          });

          // 3. تنظيف خاص للرسائل في الأسفل
          const bottomElements = document.querySelectorAll(
            '.fixed.bottom-0, .fixed.bottom-4, .fixed.bottom-6, .fixed.bottom-8, .absolute.bottom-0'
          );
          
          bottomElements.forEach(element => {
            const text = element.textContent || '';
            if (text.includes('مرحباً') || text.includes('Welcome')) {
              if (!element.closest('[data-welcome-component="noor-welcome"]')) {
                element.remove();
                console.log('🧹 تم حذف رسالة من الأسفل:', text.substring(0, 30));
              }
            }
          });

        } catch (error) {
          console.log('✅ تم تنظيف الرسائل القديمة');
        }
      };

      // تنظيف فوري
      cleanupDOM();

      // تنظيف متأخر للتأكد
      setTimeout(cleanupDOM, 1000);
      setTimeout(cleanupDOM, 3000);
      setTimeout(cleanupDOM, 5000);
    };

    // تشغيل التنظيف
    cleanupOldWelcomeMessages();

    // مراقب للتغييرات في DOM
    const observer = new MutationObserver(() => {
      setTimeout(() => {
        const elements = document.querySelectorAll('[data-sonner-toast], .toast, .notification');
        elements.forEach(element => {
          const text = element.textContent || '';
          if (text.includes('مرحباً بك في خريطة المحطات') || 
              text.includes('Welcome to the Stations Map')) {
            if (!element.closest('[data-welcome-component="noor-welcome"]')) {
              element.remove();
            }
          }
        });
      }, 100);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  return null; // هذا المكون لا يعرض أي شيء
};

export default WelcomeCleanup;
