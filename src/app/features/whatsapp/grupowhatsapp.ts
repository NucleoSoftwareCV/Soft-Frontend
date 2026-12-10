import { Component } from '@angular/core';
import { OONA_WHATSAPP_GROUP_URL } from '../../shared/utils/community-links';

@Component({
  selector: 'app-grupo-whatsapp', 
  templateUrl: './grupowhatsapp.html',
  styleUrls: ['./grupowhatsapp.css'] 
})
export class GrupoWhatsAppComponent {
  readonly whatsappUrl = OONA_WHATSAPP_GROUP_URL;
}
