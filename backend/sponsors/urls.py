from django.urls import path
from .views import (
    AcceptInvitationView, SponsorInviteView, SponsorPermissionsView, SponsorPendingInvitationsView, StudentLinksView,
    SponsorRevokeView, SponsorRulesView, SponsorWalletsView, StudentInvitationsView,
)

urlpatterns = [
    path("sponsor/link", SponsorInviteView.as_view(), name="sponsor-invite"),
    path("sponsor/invitations", StudentInvitationsView.as_view(), name="student-sponsor-invitations"),
    path("sponsor/invitations/sent", SponsorPendingInvitationsView.as_view(), name="sponsor-pending-invitations"),
    path("sponsor/links", StudentLinksView.as_view(), name="student-sponsor-links"),
    path("sponsor/invitations/<uuid:invite_code>/accept", AcceptInvitationView.as_view(), name="accept-sponsor-invitation"),
    path("sponsor/wallets", SponsorWalletsView.as_view(), name="sponsor-wallets"),
    path("sponsor/wallets/<int:wallet_id>/rules", SponsorRulesView.as_view(), name="sponsor-wallet-rules"),
    path("sponsor/links/<int:link_id>/permissions", SponsorPermissionsView.as_view(), name="sponsor-link-permissions"),
    path("sponsor/links/<int:link_id>", SponsorRevokeView.as_view(), name="revoke-sponsor-link"),
]
