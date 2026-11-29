import { mountEnhancedMenu } from '../ui/enhancedMenu.js';

mountEnhancedMenu(document.getElementById('app'), {
  onAction: (action) => console.log('[menu prototype]', action),
});
