import { Component } from '@angular/core';
import { OONA_WHATSAPP_GROUP_URL } from '../../../../shared/utils/community-links';

@Component({
  selector: 'app-community-banner',
  standalone: true,
  imports: [],
  templateUrl: './community-banner.component.html',
  styleUrl:    './community-banner.component.css',
})
export class CommunityBannerComponent {
  readonly whatsappUrl = OONA_WHATSAPP_GROUP_URL;

  readonly memberAvatars = [
    'https://i.pravatar.cc/40?img=1',
    'https://i.pravatar.cc/40?img=2',
    'https://i.pravatar.cc/40?img=3',
    'https://i.pravatar.cc/40?img=4',
    'https://i.pravatar.cc/40?img=5',
  ];
}
