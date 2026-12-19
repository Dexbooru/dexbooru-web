Feature: Versioning and Changelog

  Scenario: A guest can view the dedicated changelog page and filter by category
    Given I am on the changelog page
    Then I should see the current release version heading
    And I should not see admin-only changelog badges
    When I filter the changelog by category "Security"
    Then every displayed changelog entry should be tagged "Security"

  Scenario: A signed-in user receives the What's New modal once and dismissal persists
    Given user "user" has not seen the latest changelog
    And I am on the login page
    When I sign in as "user" with the mock password
    Then I should be redirected away from the login page
    And I should see the What's New modal
    When I acknowledge the What's New modal
    Then the What's New modal should be closed
    When I reload the page
    Then the What's New modal should remain closed

  Scenario: An owner sees admin-scoped changelog entries and can toggle auto-open settings
    Given I am on the login page
    When I sign in as "owner" with the mock password
    Then I should be redirected away from the login page
    When I navigate to the changelog page
    Then I should see admin-scoped changelog entries
    When I navigate to the instance configuration page
    Then I should see the Changelog configuration tab
